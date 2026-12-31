// From the pictures of one turn to a room with doors, windows and furniture: the draft that "This is your room" takes.
//   room(F, o) → { ok, draft, out }     F: pictures as in scan-geo.js, each may carry dep (metres), dw, dh
//      and box, what the finder saw (brain.look().box): then the furniture is found by js/things.js, one box for a thing through all pictures that show it;
//      without it the names of the dots alone have to do (furniture() below). A single photo calls things.js itself, once, at its end
//   o: { metric: the phone tracked itself, known: { door, top, wall }, body, factor of the depth net }
// Plain sums, no page: runs in a worker and in tests.
import { outline, see, FLOOR, CEIL, WALLISH, HANG } from './scan-geo.js';
import { KINDS, make } from './catalog.js';
import { walls as wallsOf, onWall, facing, inside } from './geom.js';
import { size as sizeOf } from './scale.js';
import { lift, add, tint } from './things.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = 2 * Math.PI;
const med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
const pct = (L, q, w) => { const a = L.map((v, i) => [v, w ? w[i] : 1]).sort((x, y) => x[0] - y[0]); let s = 0; for (const e of a) s += e[1]; let c = 0; for (const e of a) { c += e[1]; if (c >= q * s) return e[0]; } return a.length ? a.at(-1)[0] : NaN; };

// what the names mean as furniture. seat, table and store are decided by size afterwards
const NAME = { 7: 'bed', 57: 'bed', 131: 'bed', 23: 'seat', 30: 'seat', 31: 'seat', 19: 'seat', 75: 'seat', 97: 'seat', 110: 'seat', 69: 'seat', 39: 'soft', 15: 'table', 33: 'table', 64: 'table', 56: 'table', 10: 'store', 24: 'store', 35: 'store', 44: 'store', 55: 'store', 62: 'store', 99: 'store', 45: 'store', 70: 'store', 73: 'store', 0: '', 50: 'fridge', 71: 'hob', 118: 'hob', 129: 'dish', 107: 'washer', 37: 'bath', 65: 'wc', 145: 'shower', 36: 'lamp', 17: 'plant', 89: 'tv', 141: 'tv', 143: 'tv', 74: 'tv', 47: 'sink', 49: 'fire', 117: 'crib' };
const GROUP = new Array(256).fill(''); for (const k in NAME) GROUP[k] = NAME[k];

export function room(F, o = {}) {
  const out = outline(F, o); if (!out.ok) return { ok: false, why: out.why, out }; const best = F.every(f => f.dep) ? pick(F, out, o) : out; return finish(F, o.smooth ? o.smooth(best) : best, o);
}
const PLAIN = { 0: 1, 14: 1, 22: 1 }, UP = l => CEIL[l], LOW = l => FLOOR[l];
/** The lines of floor and ceiling can be read in more than one way: a side room may be a mirror, a step may be a cupboard. The nets also say how far everything is;
    so the walls are looked for again with those distances, and the walls that agree with them best are taken. */
function pick(F, out, o) {
  const V = F.map(f => views(f)), a = miss(F, V, out), L = [{ out, ...a }], more = [], M = out.M;
  F.forEach((f, k) => { const N = new Map(); for (const q of V[k]) { if (q.l !== 'w' || Math.abs(q.d[2]) > 0.5) continue; const h = Math.hypot(q.d[0], q.d[1]), j = Math.round(Math.atan2(q.d[0], q.d[1]) * 40); (N.get(j) || N.set(j, []).get(j)).push(q.z * a.k * h); } for (const [j, R] of N) if (R.length > 2) { const r = med(R); if (r > 40 && r < 1200) more.push({ k, az: j / 40, el: -Math.atan(f.p[2] * (M.h || 1) / r), up: 0, w: Math.min(1, R.length / 8) * 0.5, next: 0, sort: 3, r }); } });
  const ask = q => { const r = outline(F, { ...o, ...q }); if (r.ok) L.push({ out: r, ...miss(F, V, r) }); return r; };
  if (out.banned) ask({ trust: true }); if ((ask({ more }) || {}).banned) ask({ more, trust: true }); ask({ more, turn: 0.55, trust: true }); ask({ more, side: 0, trust: true }); ask({ more, side: 1, trust: true }); if (!L.slice(1).some(q => q.v < L[0].v - 0.004)) ask({ more: more.map(e => ({ ...e, w: Math.min(1, e.w * 3) })), trust: true, turn: 0.7 });
  /* A mirror, a glass door or a curtain can speak in two or three pictures only, and then bend the whole outline. So the room is read twice more, each time without every other picture of the lower row (they overlap by a sixth, nothing goes unseen);
     every reading is judged by ALL pictures. Measured on four rooms, 29 turns: share of the floor that fits 79 → 86 of 100, the hotel room with its mirror 50 → 80 */
  if (F.length >= 16 && !o.part) { const low = F.map((f, i) => i).filter(i => F[i].R[8] <= 0).sort((a, b) => Math.atan2(F[a].R[2], F[a].R[5]) - Math.atan2(F[b].R[2], F[b].R[5])); for (const half of [0, 1]) { const off = new Set(low.filter((_, i) => i % 2 !== half)), at = F.map((_, i) => i).filter(i => !off.has(i)), S = at.map(i => ({ ...F[i], edges: undefined, map: undefined })), r = outline(S, o); if (!r.ok) continue; const q = pick(S, r, { ...o, part: true }); L.push({ out: whole(q, at), ...miss(F, V, q) }); } }
  return L.reduce((b, q) => q.v < b.v - (o.part ? 0.004 : 0.006) ? q : b).out;
}
/** a reading out of some of the pictures: its edges get the numbers of the whole round again */
const whole = (r, at) => ({ ...r, E: r.E.map(e => ({ ...e, k: at[e.k] })) });
/** some directions of one picture: d in the room's axes, z the distance along it in the net's centimetres, l what is there */
function views(f) { const L = [], st = Math.max(2, Math.round(f.dw / 24)), R = f.R; for (let y = st >> 1; y < f.dh; y += st) for (let x = st >> 1; x < f.dw; x += st) { const u = (x + 0.5) / f.dw, v = (y + 0.5) / f.dh, n = f.lab[Math.min(f.H - 1, v * f.H | 0) * f.W + Math.min(f.W - 1, u * f.W | 0)], l = UP(n) ? 'c' : LOW(n) ? 'f' : PLAIN[n] ? 'w' : ''; if (!l) continue; const z = f.dep[y * f.dw + x] * 100; if (!(z > 25)) continue; const a = (u - 0.5) / f.fx, b = (0.5 - v) / f.fy; L.push({ l, z, a, b, d: [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]] }); } return L; }
/** how badly walls, floor and ceiling of this outline agree with the distances (shape) and with the names */
function miss(F, V, r) {
  const M = r.M, P = r.poly, n = P.length, E = []; let bad = 0, all = 0; F.forEach((f, k) => { const yaw = Math.atan2(f.R[2], f.R[5]), R = nod(f.R, M.tilt), px = f.p[0] + M.arm * Math.sin(yaw), py = f.p[1] + M.arm * Math.cos(yaw), pz = f.p[2] * (M.h || 1), g = M.drift * (f.turned || 0), c = Math.cos(g), s = Math.sin(g);
    for (const q of V[k]) { const X = R[0] * q.a + R[1] * q.b + R[2], Y = R[3] * q.a + R[4] * q.b + R[5], dx = X * c + Y * s, dy = Y * c - X * s, dz = R[6] * q.a + R[7] * q.b + R[8]; let t = dz < 0 ? -pz / dz : (r.H - pz) / dz, l = dz < 0 ? 'f' : 'c'; for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = dx * ey - dy * ex; if (Math.abs(det) < 1e-9) continue; const u = ((A[0] - px) * ey - (A[1] - py) * ex) / det, w = ((A[0] - px) * dy - (A[1] - py) * dx) / det; if (u > 1 && u < t && w >= 0 && w <= 1) { t = u; l = 'w'; } } all++; if (l !== q.l) bad++; E.push(Math.log(t / q.z)); } });
  if (E.length < 200) return { v: 9, k: 1, shape: 9, names: 9 }; const g = med(E), shape = E.reduce((s, v) => s + Math.min(0.5, Math.abs(v - g)), 0) / E.length, names = bad / all; return { v: shape + 1.2 * names + 0.006 * (n - 4), k: Math.exp(g), shape, names };
}
/** from the outline to doors, windows, furniture and true centimetres */
export function finish(F, out, o = {}) {
  // ---- the plan: walls straight on the paper, x to the right, y down, the first wall at the top
  const c = Math.cos(out.th), s = Math.sin(out.th), n = out.poly.length, flat = (x, y) => [c * x + s * y, s * x - c * y];
  let P = out.poly.map(p => flat(...p)); const mx = Math.min(...P.map(p => p[0])), my = Math.min(...P.map(p => p[1]));
  P = P.map(p => [p[0] - mx, p[1] - my]); let k0 = 0, best = 1e9; P.forEach((p, i) => { const q = P[(i + 1) % n]; if (q[0] - p[0] > 1 && Math.abs(q[1] - p[1]) < 0.02 * (q[0] - p[0]) && p[1] < best) { best = p[1]; k0 = i; } });
  P = P.map((_, i) => P[(i + k0) % n]); const back = i => (i + k0) % n, to = (x, y) => { const p = flat(x, y); return [p[0] - mx, p[1] - my]; };
  const ws = wallsOf(P), H = out.H, cams = F.map((f, k) => { const M = out.M, yaw = Math.atan2(f.R[2], f.R[5]), q = to(f.p[0] + M.arm * Math.sin(yaw), f.p[1] + M.arm * Math.cos(yaw)), R = nod(f.R, M.tilt); return { f, k, R: [c * R[0] + s * R[3], c * R[1] + s * R[4], c * R[2] + s * R[5], s * R[0] - c * R[3], s * R[1] - c * R[4], s * R[2] - c * R[5], R[6], R[7], R[8]], p: [q[0], q[1], f.p[2] * (M.h || 1)], fx: f.fx, fy: f.fy, lab: f.lab, W: f.W, H: f.H }; });
  const net = cams.map(C => align(C, P, H)), cook = (() => { let k = 0, n = 0; for (const C of cams) for (let i = 0; i < C.lab.length; i += 37) { n++; const l = C.lab[i]; if (l === 45 || l === 70 || l === 73 || l === 50 || l === 47 || l === 129) k++; } return k > 0.006 * n; })(), T = ws.map(w => sheet(w, cams, H, P, net, cook)), holes = ws.flatMap((w, i) => gaps(w, T[i], H, openings(w, T[i], H), out.walls[back(i)].open, cams[0], out)), size = sizeOf({ holes, H, cams, net, P }, o), dbg = {}, least = o.photo ? 2500 : 9000, things = furniture(cams, P, ws, H, T, holes, net, dbg, least);
  for (const q of things) if (q.kind === 'wardrobe' || q.kind === 'bookcase') for (const h of holes) if (h.kind === 'door' && q.wall) { const w = ws[h.wall], c = onWall(q.wall, q.s, q.d / 2), at = (c[0] - w.a[0]) * w.t[0] + (c[1] - w.a[1]) * w.t[1], off = (c[0] - w.a[0]) * w.n[0] + (c[1] - w.a[1]) * w.n[1], wide = q.wall === w ? q.w : q.d, deep = q.wall === w ? q.d : q.w; if (off - deep / 2 < 30 && Math.min(h.at + h.w, at + wide / 2) - Math.max(h.at, at - wide / 2) > 0.5 * h.w) h.no = true; }
  for (let i = holes.length; i--;) if (holes[i].no) holes.splice(i, 1);
  const m = size.k, e = i => out.err[back(i)] ?? 10, len = ws.map(w => w.len);
  // doubt of one length = doubt of the two walls it lies between; plus the doubt of the scale
  const sides = ws.map((w, i) => { const yes = !o.photo || shown((i + 1) % n) && shown((i + n - 1) % n); let own = Math.max(1.5, Math.hypot(e((i + 1) % n), e((i + n - 1) % n)) * 1.65) * m; /* a photo does not show where this wall ends: only the person knows */ if (!yes) own = Math.max(own, 0.28 * len[i] * m); return { cm: len[i] * m, own, err: Math.hypot(own, len[i] * m * size.sd * 1.65), seen: yes }; });
  function shown(i) { const w = out.walls[back(i)]; return (w.n || 0) > 3; }
  const hown = Math.max(1.5, H * 0.012 * 1.65) * m, up = v => v * m;
  const draft = { how: o.photo ? 'photo' : 'scan', scale: size.by, poly: P.map(p => p.map(v => Math.round(v * m * 10) / 10)), h: H * m, openings: holes.map(h => ({ kind: h.kind, wall: h.wall, at: up(h.at), w: up(h.w), h: up(h.h), sill: up(h.sill) })), items: tidy(things.map(t => dress(t, m)).filter(Boolean), P.map(p => p.map(v => v * m))), sides, herr: o.photo && !o.roof ? 25 : Math.hypot(hown, H * m * size.sd * 1.65), hown: o.photo && !o.roof ? 25 : hown }; if (o.photo && !o.roof) draft.h = Math.round(clamp(H * m, 240, 280));
  if (!o.photo || o.tracked) { const V = cams.flatMap((C, i) => { const f = C.f, a = net[i]; return f.box && f.dep && a ? [{ v: { R: C.R, p: C.p.map(v => v * m), fx: C.fx, fy: C.fy, dep: Float32Array.from(f.dep, z => Math.max(0, (a.k * z * 100 + a.b) * m)), dw: f.dw, dh: f.dh, lab: f.lab, W: f.W, H: f.H }, boxes: f.box, pix: f.pix, i }] : []; }); if (V.length > 0.4 * F.length) { const L = tint(add(lift(V, { poly: draft.poly, h: draft.h }), draft.items, V), V); for (const t of [...L, ...L.more]) t.pic = V[t.pic]?.i; draft.items = L; draft.more = L.more; draft.out = L.out; } }
  return { ok: true, draft, out, size, plan: { P, ws, H, T, cams, dbg, holes } };
}
/** the picture's axes with the sensor's fixed fault taken out (up/down). */
function nod(R, t) { const a = Math.cos(t), b = Math.sin(t); return [R[0], a * R[1] - b * R[2], a * R[2] + b * R[1], R[3], a * R[4] - b * R[5], a * R[5] + b * R[4], R[6], a * R[7] - b * R[8], a * R[8] + b * R[7]]; }

// ---- every wall as a sheet of squares: what do the pictures say is there?
const Q = 5; // cm
function sheet(w, cams, H, P, net, cook) {
  const nx = Math.max(1, Math.round(w.len / Q)), nz = Math.max(1, Math.round(H / Q)), N = nx * nz, v = { door: new Float32Array(N), glass: new Float32Array(N), cloth: new Float32Array(N), past: new Float32Array(N), wall: new Float32Array(N), tv: new Float32Array(N), heat: new Float32Array(N), mirror: new Float32Array(N), other: new Float32Array(N) };
  cams.forEach((C, ci) => { const a = net[ci], f = C.f;
    const side = (C.p[0] - w.a[0]) * w.n[0] + (C.p[1] - w.a[1]) * w.n[1]; if (side < 15) return;
    for (let i = 0; i < nx; i++) { const t = (i + 0.5) / nx * w.len, x = w.a[0] + w.t[0] * t, y = w.a[1] + w.t[1] * t, dx = x - C.p[0], dy = y - C.p[1], r = Math.hypot(dx, dy); if (hidden(P, C.p, x, y, r)) continue; const sq = side / r; if (sq < 0.12) continue;
      for (let j = 0; j < nz; j++) { const z = (j + 0.5) / nz * H, q = see(C, dx, dy, z - C.p[2]); if (!q) continue; const l = C.lab[Math.min(C.H - 1, q[1] * C.H | 0) * C.W + Math.min(C.W - 1, q[0] * C.W | 0)], g = sq * Math.min(1, Math.min(q[0], 1 - q[0], q[1], 1 - q[1]) / 0.05 + 0.2), at = j * nx + i;
        const k = l === 14 || l === 58 ? 'door' : l === 8 || l === 2 || l === 4 || l === 1 || l === 63 || l === 25 || l === 16 || l === 72 ? 'glass' : l === 18 ? 'cloth' : FLOOR[l] && z > 14 || CEIL[l] && z < H - 18 ? 'past' : l === 89 || l === 141 || l === 130 || l === 143 || l === 74 || !cook && (l === 71 || l === 124 || l === 118 || l === 133) ? 'tv' : l === 146 ? 'heat' : l === 27 ? 'mirror' : l === 0 || l === 22 || l === 100 || l === 134 || l === 43 ? 'wall' : 'other';
        // the depth says: the plain wall one sees here stands well behind this wall → a way through
        let put = k; if (a && (k === 'wall' || k === 'tv' || k === 'heat' || k === 'mirror') && r > 90) { const X = Math.min(f.dw - 1, q[0] * f.dw | 0), Y = Math.min(f.dh - 1, q[1] * f.dh | 0), z = a.k * f.dep[Y * f.dw + X] * 100 + a.b, want = C.R[2] * dx + C.R[5] * dy + C.R[8] * (z0(z) ? (j + 0.5) / nz * H - C.p[2] : 0); if (k === 'wall') { if (z > 1.22 * want + 25) { v.past[at] += g; continue; } } else if (z < 0.84 * want - 8) put = 'other'; }
        v[put][at] += g; } }
  });
  const top = new Array(N).fill(''); for (let i = 0; i < N; i++) { let m = 0.05; for (const k in v) if (v[k][i] > m) { m = v[k][i]; top[i] = k; } } const S = { nx, nz, top, w }; for (const q of blobs(S, 'glass', 6, 0.3)) if (q.i1 - q.i0 < 34 && q.j1 - q.j0 < 22 && q.all.some(p => { const x = p % nx; for (const d of [1, 2, 3]) for (const e of [d, -d, d * nx, -d * nx]) if (Math.abs((p + e + N) % N % nx - x) < 4 && top[p + e] === 'tv') return true; return false; })) for (const p of q.all) top[p] = 'tv'; return S;
}
const z0 = () => true;
/** is a piece of another wall in between? */
function hidden(P, p, x, y, r) { const n = P.length; if (n < 5) return false; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], dx = x - p[0], dy = y - p[1], det = dx * ey - dy * ex; if (Math.abs(det) < 1e-9) continue; const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / det, u = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / det; if (t > 0.01 && t < 1 - 6 / r && u >= 0 && u <= 1) return true; } return false; }
/** a way through the wall, seen because what lies behind it goes on. ways: [[bearing, bearing] …] from the lens, in the room's own axes (not yet laid on the paper) */
function gaps(w, S, H, found, ways, C, out) {
  if (!ways || !ways.length) return found; const c = Math.cos(out.th), s = Math.sin(out.th), L = found.slice();
  const along = b => { const x = Math.sin(b), y = Math.cos(b), dx = c * x + s * y, dy = s * x - c * y, det = dx * w.n[0] + dy * w.n[1]; if (Math.abs(det) < 0.03) return NaN; const t = ((w.a[0] - C.p[0]) * w.n[0] + (w.a[1] - C.p[1]) * w.n[1]) / det; return t > 0 ? (C.p[0] + dx * t - w.a[0]) * w.t[0] + (C.p[1] + dy * t - w.a[1]) * w.t[1] : NaN; };
  for (const g of ways) {
    let a = along(g[0]), b = along(g[1]); if (!(a === a && b === b)) continue; if (a > b) [a, b] = [b, a]; a = Math.max(0, a); b = Math.min(w.len, b); const wide = b - a; if (wide < 55 || wide > 330) continue;
    if (L.some(o => Math.min(b, o.at + o.w) - Math.max(a, o.at) > 0.25 * Math.min(wide, o.w))) continue; // the names know it already, or it is a window
    const cm = w.len / S.nx, high = []; /* the piece of wall over it */ for (let i = Math.max(0, a / cm | 0); i <= Math.min(S.nx - 1, b / cm | 0); i++) for (let j = Math.round(150 / Q); j < S.nz; j++) if (S.top[j * S.nx + i] === 'wall') { high.push(j * H / S.nz); break; }
    // plain wall is seen there: a niche or a fault of the depth, no way through. A leaf in it: a door that stands open
    let thru = 0, leaf = 0, all = 0; for (let i = a / cm | 0; i <= Math.min(S.nx - 1, b / cm | 0); i++) for (let j = Math.round(14 / Q); j < Math.min(S.nz, Math.round(185 / Q)); j++) { const k = S.top[j * S.nx + i]; if (!k) continue; all++; if (k === 'past') thru++; else if (k === 'door') leaf++; } if (thru + leaf < 0.45 * all || all < 40) continue;
    L.push({ kind: leaf > 0.12 * all && wide < 130 ? 'door' : 'opening', wall: w.i, at: a, w: wide, h: Math.min(H - 4, high.length > 0.3 * wide / cm ? clamp(med(high), 185, 240) : 205), sill: 0, leaf: 0, past: 1, sure: false, i0: a / cm | 0, i1: b / cm | 0 });
  } return L;
}
const runs = (n, f, gap, min) => { const R = []; let a = -1, last = -9; for (let i = 0; i <= n; i++) { const on = i < n && f(i); if (on) { if (a < 0 || i - last > gap + 1) { if (a >= 0) R.push([a, last]); a = i; } last = i; } } if (a >= 0) R.push([a, last]); return R.filter(r => r[1] - r[0] + 1 >= min); };
function openings(w, S, H) {
  const { nx, nz, top } = S, out = [], at = (i, j) => top[j * nx + i], lo = Math.round(14 / Q), hi = Math.min(nz - 1, Math.round(185 / Q)), cm = w.len / nx;
  const col = (i, set, a, b) => { let y = 0, k = 0; for (let j = a; j <= b; j++) { const c = at(i, j); if (c === '' || c === 'other') continue; k++; if (set[c]) y++; } return [y, k]; };
  const foot = i => { for (let j = 0; j < nz; j++) { const c = at(i, j); if (c && c !== 'other') return j * Q; } return 999; }, doorish = i => { const [y, k] = col(i, { door: 1, past: 1 }, lo, hi); return k > 9 && y > 0.6 * k && (foot(i) < 45 || col(i, { door: 1 }, lo, hi)[0] > 0.6 * y); };
  for (const [a, b] of runs(nx, doorish, 2, 50 / cm)) {
    let L = a, R = b, leaf = 0, past = 0; for (let i = a; i <= b; i++) for (let j = lo; j <= hi; j++) { if (at(i, j) === 'door') leaf++; if (at(i, j) === 'past') past++; }
    if (past > 0.12 * (leaf + past) && leaf > 0.12 * (leaf + past)) { const G = runs(nx, i => i >= a && i <= b && col(i, { past: 1 }, lo, hi)[0] > 5, 3, 40 / cm)[0]; if (G && (R - L) * cm > 105) { L = Math.max(a, G[0] - 1); R = Math.min(b, G[1] + 1); } } // an open leaf beside the way through
    if (leaf > past) { const go = i => { const [y, k] = col(i, { door: 1, past: 1, glass: 1 }, lo, hi); return i >= 0 && i < nx && k > 9 && y > 0.85 * k; }; while ((R - L + 1) * cm < 105 && go(R + 1)) R++; while ((R - L + 1) * cm < 105 && go(L - 1)) L--; }
    const tops = []; for (let i = L; i <= R; i++) { let t = -1; for (let j = lo; j < nz; j++) { const c = at(i, j); if (c === 'door' || c === 'past' && j < nz - 5) t = j; else if (c === 'wall' && j - t > 2 && t > 20) break; } if (t > 20) tops.push((t + 1) * Q * H / (nz * Q)); }
    const wide = (R - L + 1) * cm, h = tops.length ? med(tops) : 205; if (wide < 50 || h < 150) continue; const kind = wide > 210 || leaf < 0.15 * past ? 'opening' : 'door'; out.push({ kind, wall: w.i, at: L * cm, w: kind === 'door' && wide > 130 && wide < 210 ? wide : wide, h: Math.min(h, H - 4), sill: 0, leaf, past, sure: tops.length > 0.6 * (R - L + 1) && leaf > past * 0.7, i0: L, i1: R });
  }
  const free = i => !out.some(o => i >= o.i0 - 1 && i <= o.i1 + 1), glassy = i => { let y = 0; for (let j = 2; j < nz; j++) if (at(i, j) === 'glass') y++; return y > 5; }, cloth = i => { let y = 0; for (let j = 2; j < nz; j++) if (at(i, j) === 'cloth') y++; return y > 9; };
  const lit = runs(nx, i => free(i) && glassy(i), 5, 30 / cm).reduce((R, r) => { const l = R.at(-1); let c = 0; if (l) for (let i = l[1] + 1; i < r[0]; i++) if (cloth(i)) c++; if (l && c > 0.7 * (r[0] - l[1] - 1) && (r[0] - l[1]) * cm < 120) l[1] = r[1]; else R.push(r); return R; }, []), hung = runs(nx, i => free(i) && cloth(i), 3, 15 / cm), used = new Set();
  for (const [a, b] of lit) {
    const L = [], T = []; for (let i = a; i <= b; i++) for (const [p, q] of runs(nz, j => at(i, j) === 'glass', 3, 5)) { L.push(p); T.push(q + 1); } if (!L.length) continue; const sill = pct(L, 0.3) * H / nz, high = pct(T, 0.7) * H / nz, wide = (b - a + 1) * cm; if (high - sill < 30) continue;
    const door = sill < 32 && high > 170; out.push({ kind: door ? 'balcony' : 'window', wall: w.i, at: a * cm, w: wide, h: high - (door ? 0 : sill), sill: door ? 0 : sill, i0: a, i1: b, glass: true });
  }
  // cloth alone hides a window
  for (const [a, b] of hung) { let z0 = nz, z1 = 0; for (let i = a; i <= b; i++) for (let j = 0; j < nz; j++) if (at(i, j) === 'cloth') { z0 = Math.min(z0, j); z1 = Math.max(z1, j); } S.cloth = [...(S.cloth || []), { at: a * cm, w: (b - a + 1) * cm, z0: z0 * H / nz, z1: (z1 + 1) * H / nz }]; if ((b - a + 1) * cm < 95 || out.some(o => o.glass && o.i0 <= b + 4 && o.i1 >= a - 4)) continue; const wide = (b - a + 1) * cm; out.push({ kind: 'window', wall: w.i, at: a * cm + 0.08 * wide, w: wide * 0.84, sill: 90, h: Math.max(60, Math.min(H - 25, z1 * H / nz - 12) - 90), i0: a, i1: b, guess: true }); }
  return out.map(o => ({ ...o, at: clamp(o.at, 0, w.len - 20), w: Math.min(o.w, w.len - clamp(o.at, 0, w.len - 20)) }));
}

// ---- how long is a centimetre? every usual thing gives an opinion with its doubt; the opinions are weighed
function hitRoom(P, H, p, D) { // along D (its length = one unit of depth) to floor, ceiling or wall
  let t = D[2] < -1e-6 ? -p[2] / D[2] : D[2] > 1e-6 ? (H - p[2]) / D[2] : 1e9, what = D[2] < 0 ? 0 : 1; const n = P.length;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], det = D[0] * ey - D[1] * ex; if (Math.abs(det) < 1e-9) continue; const u = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / det, v = ((a[0] - p[0]) * D[1] - (a[1] - p[1]) * D[0]) / det; if (u > 1 && u < t && v >= -0.001 && v <= 1.001) { t = u; what = 2 + i; } }
  return [t, what];
}
const dirOf = (C, u, v) => { const a = (u - 0.5) / C.fx, b = (0.5 - v) / C.fy, R = C.R; return [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]]; };
const labAt = (C, u, v) => C.lab[Math.min(C.H - 1, v * C.H | 0) * C.W + Math.min(C.W - 1, u * C.W | 0)];
/** the net's metres against the room's units: one factor and a small shift for each picture, from its plain walls, floor and ceiling. */
function align(C, P, H) {
  const f = C.f; if (!f.dep) return null; const A = [], st = Math.max(3, Math.round(f.dw / 60)); for (let y = st; y < f.dh - st; y += st) for (let x = st; x < f.dw - st; x += st) { const u = (x + 0.5) / f.dw, v = (y + 0.5) / f.dh, l = labAt(C, u, v), [t, w] = hitRoom(P, H, C.p, dirOf(C, u, v)); if (w === 0 ? !FLOOR[l] : w === 1 ? !CEIL[l] : !(l === 0 || l === 14 || l === 22)) continue; const z = f.dep[y * f.dw + x] * 100; if (z > 20 && t > 30 && t < 1200) A.push([z, t]); }
  if (A.length < 40) return null; let k = med(A.map(a => a[1] / a[0])), b = 0; const k1 = k;
  for (let it = 0; it < 8; it++) { let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (const [z, t] of A) { const r = (k * z + b - t) / t, w = 1 / (t * t) / (1 + (r / 0.06) ** 2); sw += w; sx += w * z; sy += w * t; sxx += w * z * z; sxy += w * z * t; } const reg = A.length * 0.02 / 60 ** 2, d = (sw + reg) * sxx - sx * sx; if (Math.abs(d) < 1e-12) break; k = ((sw + reg) * sxy - sx * sy) / d; b = (sy - k * sx) / (sw + reg); if (!(k > 0.3 * k1 && k < 3 * k1)) { k = k1; b = 0; break; } }
  return { k, b, k1, n: A.length };
}

// ---- furniture: the depth of every picture, set right by the walls and the floor of the same picture, laid on the floor plan
function furniture(cams, P, ws, H, T, holes, net, dbg, least) {
  const pts = {}, rug = [], X = Math.max(...P.map(p => p[0])), Y = Math.max(...P.map(p => p[1]));
  cams.forEach((C, ci) => {
    const f = C.f, a = net[ci]; const st = 2;
    // rugs lie on the floor: no depth needed
    for (let v = 0.01; v < 1; v += 0.012) for (let u = 0.01; u < 1; u += 0.012) { if (labAt(C, u, v) !== 28) continue; const [t, w] = hitRoom(P, H, C.p, dirOf(C, u, v)); if (w) continue; const D = dirOf(C, u, v); if (t < 550) rug.push([C.p[0] + D[0] * t, C.p[1] + D[1] * t, 0, t * t]); }
    if (!f.dep || !a) return;
    const foot = new Float32Array(f.dw).fill(NaN), g0 = new Array(f.dw).fill('');
    // where a thing stands on the floor, its place is known exactly
    for (let x = 0; x < f.dw; x++) { const u = (x + 0.5) / f.dw; let on = 0; for (let y = f.dh - 1; y > 2; y--) { const v = (y + 0.5) / f.dh, l = labAt(C, u, v); if (FLOOR[l]) { on++; continue; } if (on > 2 && GROUP[l]) { const D = dirOf(C, u, v + 0.5 / f.dh), t = D[2] < -0.02 ? -C.p[2] / D[2] : 0, z = a.k * f.dep[Math.max(0, y - 2) * f.dw + x] * 100 + a.b; if (t > 40 && t < 900 && z > 20) { foot[x] = t / z; g0[x] = GROUP[l]; } } break; } }
    const fix = (x, g) => { const L = []; for (let i = Math.max(0, x - 8); i <= Math.min(f.dw - 1, x + 8); i++) if (g0[i] === g && foot[i] > 0) L.push(foot[i]); return L.length > 3 ? clamp(med(L), 0.8, 1.25) : 1; };
    for (let x = 1; x < f.dw - 1; x += st) { let g = '', k = 1; for (let y = 1; y < f.dh - 1; y += st) { const u = (x + 0.5) / f.dw, v = (y + 0.5) / f.dh, l = labAt(C, u, v), q = GROUP[l]; if (!q) continue; if (q !== g) { g = q; k = fix(x, g); }
      const i = y * f.dw + x, z0 = f.dep[i], e = Math.max(Math.abs(f.dep[i + 1] - z0), Math.abs(f.dep[i - 1] - z0), Math.abs(f.dep[i + f.dw] - z0), Math.abs(f.dep[i - f.dw] - z0)); if (e > 0.06 * z0) continue;         // the smeared rim of a thing
      const z = (a.k * z0 * 100 + a.b) * k; if (z > 640) continue; const D = dirOf(C, u, v), p = [C.p[0] + D[0] * z, C.p[1] + D[1] * z, C.p[2] + D[2] * z]; if (p[2] < 3 || p[2] > H - 3 || p[0] < -15 || p[1] < -15 || p[0] > X + 15 || p[1] > Y + 15) continue;
      const w = z * z / (C.fx * C.fy * f.dw * f.dh / (st * st)); (pts[q] ??= []).push([p[0], p[1], p[2], Math.min(w, 60), l, ci]); } }
  });
  // black or steel fronts are often taken for ovens: outside a kitchen they are cupboards
  const sum = (g, ...k) => (pts[g] || []).reduce((s, p) => s + (k.length && !k.includes(p[4]) ? 0 : p[3]), 0), cook = sum('hob') + sum('fridge') + sum('sink') + sum('store', 45, 70, 73), sleep = sum('bed'); dbg.cook = cook; dbg.sleep = sleep;
  if (cook < least || sleep > 1.2 * cook) for (const g of ['hob', 'dish', 'fridge']) { (pts.store ??= []).push(...(pts[g] || []).map(p => [p[0], p[1], p[2], p[3], 10, p[5]])); delete pts[g]; }
  const fixed = []; if (!(cook < least || sleep > 1.2 * cook)) { fixed.push(...kitchen(pts, ws, H)); for (const g of ['hob', 'sink', 'dish']) delete pts[g]; if (pts.store) pts.store = pts.store.filter(p => !fixed.some(k => k.zone(p))); }
  const L = heaps(pts, P, X, Y, dbg); for (const g of ['lamp', 'plant']) if (pts[g]) for (const c of heaps({ [g]: pts[g] }, P, X, Y)) L.push(c);
  for (const c of heaps({ rug }, P, X, Y)) if ((c.x1 - c.x0) > 60 && (c.y1 - c.y0) > 60) L.push(c);
  const tvs = pts.tv ? heaps({ tv: pts.tv }, P, X, Y) : [];
  return [...fixed, ...name(L, ws, P, H, T, holes, cams, sleep > 1.2 * cook ? 0 : cook / least, tvs)];
}
/** points on the floor plan → separate things. pts: { sort: [[x, y, z, weight, name, picture]] } */
function heaps(pts, P, X, Y, dbg) {
  const B = 5, nx = Math.ceil((X + 30) / B), ny = Math.ceil((Y + 30) / B), n = nx * ny, at = p => clamp(Math.floor((p[1] + 15) / B), 0, ny - 1) * nx + clamp(Math.floor((p[0] + 15) / B), 0, nx - 1), G = Object.keys(pts).filter(g => dbg ? !['soft', 'lamp', 'plant', 'tv', ''].includes(g) : true), M = G.map(g => { const h = new Float32Array(n); for (const p of pts[g]) h[at(p)] += p[3]; const s = new Float32Array(n); for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = y * nx + x; s[i] = h[i] * 0.4 + 0.1 * (h[i - 1] + h[i + 1] + h[i - nx] + h[i + nx]) + 0.05 * (h[i - nx - 1] + h[i - nx + 1] + h[i + nx - 1] + h[i + nx + 1]); } return s; });
  const top = new Int8Array(n).fill(-1); for (let i = 0; i < n; i++) { let m = 0; G.forEach((g, k) => { const cut = g === 'rug' ? 1 : g === 'lamp' || g === 'plant' ? 4 : 7; if (M[k][i] > cut && M[k][i] > m) { m = M[k][i]; top[i] = k; } }); }
  const gb = G.indexOf('bed'), gs = G.indexOf('seat'); if (gb >= 0 && gs >= 0) { const done = new Uint8Array(n); for (let i = 0; i < n; i++) { if (top[i] !== gb || done[i]) continue; const st = [i], all = []; let x0 = nx, x1 = 0, y0 = ny, y1 = 0; done[i] = 1; while (st.length) { const j = st.pop(), x = j % nx, y = j / nx | 0; all.push(j); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = j + dy * nx + dx; if (q >= 0 && q < n && top[q] === gb && !done[q]) { done[q] = 1; st.push(q); } } } const a = (x1 - x0 + 1) * B, b = (y1 - y0 + 1) * B; if (Math.max(a, b) < 165 || Math.min(a, b) < 70 || all.length * B * B < 0.45 * a * b) for (const q of all) top[q] = gs; } }
  if (dbg) Object.assign(dbg, { nx, ny, B, G, top });
  const id = new Int32Array(n).fill(-1), C = []; for (let i = 0; i < n; i++) { if (top[i] < 0 || id[i] >= 0) continue; const k = C.length, g = top[i], st = [i], c = { g: G[g], cells: 0, touch: {}, p: [] }; id[i] = k; while (st.length) { const j = st.pop(), x = j % nx, y = j / nx | 0; c.cells++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const q = b * nx + a; if (top[q] === g) { if (id[q] < 0) { id[q] = k; st.push(q); } } else if (top[q] >= 0) c.touch[q] = 1; } } C.push(c); }
  // crumbs at the rim of something bigger belong to it
  C.forEach((c, k) => { c.to = k; const e = Object.keys(c.touch); if (c.cells > (c.g === 'seat' ? 70 : 40) || e.length < 0.75 * Math.sqrt(c.cells)) return; const v = {}; for (const q of e) if (C[id[q]].cells > (c.cells > 40 && C[id[q]].g !== 'bed' ? 1e9 : 2.5 * c.cells)) v[id[q]] = (v[id[q]] || 0) + 1; const best = Object.entries(v).sort((a, b) => b[1] - a[1])[0]; if (best) c.to = +best[0]; });
  G.forEach((g, gi) => { for (const p of pts[g]) { let k = id[at(p)]; if (k < 0) continue; k = C[k].to; if (C[k].g === g || g === 'bed' && C[k].g === 'seat') C[k].p.push(p); } });
  const cell = Array.from({ length: C.length }, () => []); for (let i = 0; i < n; i++) if (id[i] >= 0) cell[C[id[i]].to].push([(i % nx + 0.5) * B - 15, ((i / nx | 0) + 0.5) * B - 15]);
  return C.map((c, k) => { if (c.to !== k || c.p.length < 25) return null; const w = c.p.map(p => p[3]), q = (i, t) => pct(c.p.map(p => p[i]), t, w), nm = {}; for (const p of c.p) nm[p[4]] = (nm[p[4]] || 0) + p[3]; const xs = cell[k].map(p => p[0]), ys = cell[k].map(p => p[1]), e = (a, t, s) => pct(a, t) + s * B / 2; const turned = askew(cell[k], B); return { g: c.g, turned, x0: e(xs, 0.03, -1), x1: e(xs, 0.97, 1), y0: e(ys, 0.03, -1), y1: e(ys, 0.97, 1), z0: q(2, 0.04), z1: q(2, 0.95), area: w.reduce((s, v) => s + v, 0), cells: cell[k], nm, n: c.p.length, views: new Set(c.p.map(p => p[5])).size }; }).filter(c => c && c.area > (c.g === 'rug' ? 4000 : 350) && c.cells.length >= (c.g === 'lamp' || c.g === 'plant' ? 6 : 24));
}
function askew(A, B) { const at = a => { const c = Math.cos(a), s = Math.sin(a), u = A.map(p => c * p[0] + s * p[1]), v = A.map(p => -s * p[0] + c * p[1]), u0 = pct(u, 0.03), u1 = pct(u, 0.97), v0 = pct(v, 0.03), v1 = pct(v, 0.97), U = (u0 + u1) / 2, V = (v0 + v1) / 2; return { a, w: u1 - u0 + B, d: v1 - v0 + B, x: c * U - s * V, y: s * U + c * V }; }; const z = at(0); let m = z; for (let g = 20; g <= 70; g += 5) { const q = at(g * Math.PI / 180); if (q.w * q.d < m.w * m.d) m = q; } return m !== z && m.w * m.d < 0.68 * z.w * z.d && A.length > 40 ? m : null; }
const share = (c, ...k) => { let a = 0, s = 0; for (const i in c.nm) { s += c.nm[i]; if (k.includes(+i)) a += c.nm[i]; } return a / s; };
/** cupboards, hob and sink along the walls. Every wall is a strip; what stands in it at every 5 cm? */
function kitchen(pts, ws, H) {
  const out = [], G = ['store', 'hob', 'sink', 'dish'], near = p => { let b = null, m = 105; for (const w of ws) { const s = (p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], d = (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]; if (s < -8 || s > w.len + 8 || d < -20) continue; if (Math.abs(d) < m) { m = Math.abs(d); b = [w, clamp(s, 0, w.len - 0.1), d]; } } return b; };
  const S = new Map(ws.map(w => [w, { n: Math.ceil(w.len / 5), low: {}, up: null, front: [] }])); for (const q of S.values()) { for (const g of G) q.low[g] = new Float32Array(q.n); q.up = new Float32Array(q.n); }
  for (const g of G) for (const p of pts[g] || []) for (const w of ws) { const s = (p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], d = (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]; if (s < 0 || s >= w.len || d < -20) continue; const q = S.get(w), i = s / 5 | 0; if (p[2] < 112 && d < 88) { if (d > 12) q.low[g][i] += p[3]; } else if (p[2] > 135 && d < 62 && g !== 'sink') q.up[i] += p[3]; }
  const has = (q, i) => G.reduce((s, g) => s + q.low[g][i], 0), runsOf = new Map(); for (const [w, q] of S) runsOf.set(w, runs(q.n, i => has(q, i) > 35, 3, 9));
  // in a corner one of the two walls keeps the square: the longer run
  const L = [...runsOf].flatMap(([w, R]) => R.map(r => ({ w, a: r[0] * 5, b: Math.min(w.len, (r[1] + 1) * 5) }))).sort((p, q) => q.b - q.a - (p.b - p.a)), kept = [];
  for (const r of L) { const n = ws.length; for (const k of kept) { if (k.w === r.w) continue; const nx = ws[(k.w.i + 1) % n], pv = ws[(k.w.i + n - 1) % n]; if (nx === r.w && k.b > k.w.len - 45) r.a = Math.max(r.a, 62); if (pv === r.w && k.a < 45) r.b = Math.min(r.b, r.w.len - 62); } if (r.b - r.a > 32) kept.push(r); }
  for (const r of kept) { const q = S.get(r.w), at = (g, wide) => { const o = q.low[g]; let m = 0, k = -1; const h = wide / 10 | 0; for (let i = r.a / 5 + h | 0; i <= r.b / 5 - h; i++) { let v = 0, all = 0; for (let j = i - h; j < i + h; j++) { v += o[j] || 0; all += has(q, clamp(j, 0, q.n - 1)); } if (v > m && v > (g === 'sink' ? 0.04 : 0.3) * all) { m = v; k = i; } } return k < 0 || m < (g === 'sink' ? 90 : 220) ? null : k * 5; }, cut = [];
    for (const [g, kind, wide] of [['hob', 'hob', 60], ['sink', 'sink', 80], ['dish', 'dishwasher', 60]]) { const s = at(g, wide); if (s !== null && !cut.some(c => Math.abs(c.s - s) < (c.wide + wide) / 2 - 5)) cut.push({ s, kind, wide }); }
    const put = (kind, a, b, h, up) => out.push({ kind, wall: r.w, s: (a + b) / 2, w: b - a, d: up ? 35 : 62, h, up, score: 9000, zone: p => { const s = (p[0] - r.w.a[0]) * r.w.t[0] + (p[1] - r.w.a[1]) * r.w.t[1], d = (p[0] - r.w.a[0]) * r.w.n[0] + (p[1] - r.w.a[1]) * r.w.n[1]; return s > a - 25 && s < b + 25 && d < 95; } });
    let x = r.a; for (const c of cut.sort((p, q) => p.s - q.s)) { const a = Math.max(x, c.s - c.wide / 2), b = a + c.wide; if (a - x > 24) put('counter', x, a, 90); put(c.kind, a, b, 90); x = b; } if (r.b - x > 24) put('counter', x, r.b, 90);
  }
  for (const [w, q] of S) for (const u of runs(q.n, i => q.up[i] > 40, 3, 9)) { const k = kept.find(k => k.w === w && k.a < u[1] * 5 && k.b > u[0] * 5); if (!k) continue; const a = Math.max(k.a - 10, u[0] * 5), b = Math.min(k.b + 10, (u[1] + 1) * 5); if (b - a > 38) out.push({ kind: 'wallunit', wall: w, s: (a + b) / 2, w: b - a, d: 35, h: 70, up: 142, score: 8000, zone: () => false }); }
  return out;
}
function name(L, ws, P, H, T, holes, cams, kitchen, tvs) {
  const R = [], near = c => { let b = null; for (const w of ws) { const S = [[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]].map(p => [(p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]]), s0 = Math.min(...S.map(p => p[0])), s1 = Math.max(...S.map(p => p[0])), d0 = Math.min(...S.map(p => p[1])), d1 = Math.max(...S.map(p => p[1])); const on = Math.min(s1, w.len) - Math.max(s0, 0); if (on < 0.5 * (s1 - s0) || d1 < 0) continue; const q = { w, s0: Math.max(0, s0), s1: Math.min(w.len, s1), d0, d1 }; if (c.g === 'store') { const L = c.cells.map(p => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]); q.dm = med(L); if (d1 - d0 > 1.35 * (s1 - s0) && s1 - s0 < 70 || d1 > 150) continue; q.d1 = Math.min(d1, q.dm + 12); q.d0 = Math.min(d0, q.dm - 35); } if (!b || Math.abs(d0) - 0.15 * (s1 - s0) < Math.abs(b.d0) - 0.15 * (b.s1 - b.s0)) b = q; } return b; };
  const wall = (kind, b, c, more = {}) => ({ kind, w: b.s1 - b.s0, d: b.d1 - Math.max(0, Math.min(b.d0, 0)), h: c.z1, wall: b.w, s: (b.s0 + b.s1) / 2, score: c.area, ...more }), free = (kind, c, r, more = {}) => ({ kind, x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, r, w: c.x1 - c.x0, d: c.y1 - c.y0, h: c.z1, score: c.area, ...more });
  const cook = kitchen > 1, beds = [];
  // the foot of a bed behind its bars is the same bed
  const B0 = L.filter(c => c.g === 'bed').sort((a, b) => b.cells.length - a.cells.length); for (const c of B0) for (const q of B0) if (q !== c && !q.gone && !c.gone && gap(q, c) < 32 && q.cells.length < 0.6 * c.cells.length) { const x0 = Math.min(c.x0, q.x0), x1 = Math.max(c.x1, q.x1), y0 = Math.min(c.y0, q.y0), y1 = Math.max(c.y1, q.y1); if (Math.max(x1 - x0, y1 - y0) < 250) Object.assign(c, { x0, x1, y0, y1, area: c.area + q.area, cells: [...c.cells, ...q.cells] }); q.gone = true; }
  // what is left of a table under its own things: a drawer, a chair's arm
  const T0 = L.filter(c => c.g === 'table').sort((a, b) => b.cells.length - a.cells.length); for (const c of T0) for (const q of L) if (q !== c && !q.gone && !c.gone && (q.g === 'store' && q.z1 < 92 && q.z0 < 60 || q.g === 'table') && q.cells.length < 1.01 * c.cells.length && gap(q, c) < 62) { const x0 = Math.min(c.x0, q.x0), x1 = Math.max(c.x1, q.x1), y0 = Math.min(c.y0, q.y0), y1 = Math.max(c.y1, q.y1), A = (x1 - x0) * (y1 - y0), B = (c.x1 - c.x0) * (c.y1 - c.y0); const a = near(c), b = near(q); if (q.g === 'table' && a && b && a.w === b.w && a.d1 < 88 && b.d1 < 88 && Math.max(x1 - x0, y1 - y0) < 200 && gap(q, c) < 62) { Object.assign(c, { x0, x1, y0, y1, area: c.area + q.area, desk: true }); q.gone = true; continue; } if (gap(q, c) >= 12) continue; if (A < 1.6 * B && Math.max(x1 - x0, y1 - y0) < 240 && Math.min(x1 - x0, y1 - y0) < 110) { Object.assign(c, { x0, x1, y0, y1, z1: Math.max(c.z1, Math.min(q.z1, 82)), area: c.area + q.area, desk: q.g === 'store' || c.desk }); q.gone = true; } else if (q.g === 'table' && Math.max(q.x1 - q.x0, q.y1 - q.y0) < 66) q.gone = true; }
  for (const c of L) {
    if (c.gone || c.g === 'seat' && (c.area < 1300 || c.z1 < 28)) continue; const b = near(c), W = c.x1 - c.x0, D = c.y1 - c.y0, big = Math.max(W, D), small = Math.min(W, D), at = b && b.d0 < 45;
    if (c.g === 'bed') { if (big < 90 || c.z1 < 24) continue; // the head stands at a wall: the wall nearest to one of the short ends
      const E = ws.map(w => { const S = [[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]].map(p => [(p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]]), s0 = Math.min(...S.map(p => p[0])), s1 = Math.max(...S.map(p => p[0])), d0 = Math.min(...S.map(p => p[1])), d1 = Math.max(...S.map(p => p[1])), m = (s0 + s1) / 2; if (m < 0 || m > w.len) return null; const deep = d1 - Math.max(0, d0); return { w, s0, s1, d0, d1, cost: Math.abs(d0) / 40 + Math.abs(d1 - 208) / 45 + Math.abs(s1 - s0 - (s1 - s0 > 125 ? 165 : 98)) / 60 }; }).filter(Boolean).sort((p, q) => p.cost - q.cost)[0]; if (!E) continue;
      const w = E.s1 - E.s0; beds.push(E); if (w > 165) { const n = Math.ceil(w / 5), row = new Array(n).fill(0); for (const p of c.cells) { const s = (p[0] - E.w.a[0]) * E.w.t[0] + (p[1] - E.w.a[1]) * E.w.t[1], d = (p[0] - E.w.a[0]) * E.w.n[0] + (p[1] - E.w.a[1]) * E.w.n[1]; if (d > 70 && d < 185) row[clamp((s - E.s0) / 5 | 0, 0, n - 1)]++; } const R2 = runs(n, i => row[i] > 7, 1, 12); if (R2.length === 2 && w > 185) { for (const [a, b] of R2) R.push({ kind: 'single', w: clamp((b - a + 1) * 5, 80, 125), d: clamp(E.d1, 190, 215), h: clamp(c.z1, 80, 125), wall: E.w, s: E.s0 + (a + b + 1) * 2.5, score: c.area / 2 }); continue; } } R.push({ kind: w < 128 ? 'single' : 'bed', w, d: clamp(E.d1, 190, 220), h: clamp(c.z1, 80, 125), wall: E.w, s: (E.s0 + E.s1) / 2, score: c.area }); continue; }
    if (c.g === 'seat') {
      if (c.turned && c.turned.w * c.turned.d > 2500) { const q = c.turned, long = Math.max(q.w, q.d), deep = Math.min(q.w, q.d), a = q.a * 180 / Math.PI + (q.w >= q.d ? 0 : 90), one = share(c, 19, 75) < 0.5, X = P.map(p => p[0]), Y = P.map(p => p[1]), g = [(Math.min(...X) + Math.max(...X)) / 2 - q.x, (Math.min(...Y) + Math.max(...Y)) / 2 - q.y], A = a * Math.PI / 180, r = -Math.sin(A) * g[0] + Math.cos(A) * g[1] >= 0 ? a : a + 180; if (one) { R.push({ kind: long > 125 ? 'sofa' : 'armchair', x: q.x, y: q.y, r: r % 360, w: long, d: clamp(deep, 70, 100), h: c.z1, score: c.area }); continue; } }
      const sofa = share(c, 23), arm = share(c, 30, 31), ch = share(c, 19, 75), stool = share(c, 97, 110), mid = [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2];
      if (big > 135 && (sofa + arm > 0.45)) { if (at) R.push(wall('sofa', b, c, { d: clamp(b.d1, 78, 105) })); else { const along = W >= D, face = look(mid, along ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]], L, P); R.push({ kind: 'sofa', x: mid[0], y: mid[1], r: facing(face), w: big, d: clamp(small, 78, 105), h: c.z1, score: c.area }); } continue; }
      if (stool > 0.5 && c.z1 < 62) { R.push(free('pouf', c, 0, { d: W })); continue; }
      const many = ch > 0.5 && big > 115 ? Math.round(big / 62) : 1, kind = sofa + arm > 0.5 || small > 72 && many === 1 ? 'armchair' : 'chair'; for (let i = 0; i < many; i++) { const t = (i + 0.5) / many, m = W >= D ? [c.x0 + W * t, mid[1]] : [mid[0], c.y0 + D * t], face = look(m, [[0, 1], [0, -1], [1, 0], [-1, 0]], L, P, kind === 'chair'); R.push({ kind, x: m[0], y: m[1], r: facing(face), w: kind === 'chair' ? 45 : clamp(many > 1 ? big / many : (W + D) / 2, 65, 100), d: kind === 'chair' ? 48 : clamp((W + D) / 2, 70, 95), h: c.z1, score: c.area / many }); } continue; }
    if (c.g === 'table') {
      if (big < 28) continue; const desk = share(c, 33), low = share(c, 64); const bedside = big < 85 && beds.length + L.filter(q => q.g === 'bed').length && L.some(q => q.g === 'bed' && gap(q, c) < 40);
      if (bedside) { R.push(b && b.d0 < 60 ? wall('night', b, c, { w: clamp(b.s1 - b.s0, 38, 65), d: 42, h: clamp(c.z1, 45, 70) }) : free('night', c, 0)); continue; }
      if (c.z1 < 58 || low > 0.6 && c.z1 < 66) { R.push(big < 62 ? free('side', c, 0, { d: W }) : { ...free('coffee', c, W >= D ? 0 : 90), w: big, d: small }); continue; }
      if (at && (desk > 0.35 || c.desk || small < 95)) { R.push(wall(desk > 0.2 || c.desk || cook === false ? 'desk' : 'console', b, c, { d: clamp(b.d1, 45, 80) })); continue; }
      R.push({ ...free('dining', c, W >= D ? 0 : 90), w: big, d: small }); continue; }
    if (c.g === 'store') {
      const book = share(c, 62, 24), top = share(c, 45, 70, 73), w = b ? b.s1 - b.s0 : big; if (big < 28) continue;
      if (c.turned && c.z0 < 90) { const q = c.turned, long = Math.max(q.w, q.d), a = q.a * 180 / Math.PI + (q.w >= q.d ? 0 : 90), A = a * Math.PI / 180, X = P.map(p => p[0]), Y = P.map(p => p[1]), g = [(Math.min(...X) + Math.max(...X)) / 2 - q.x, (Math.min(...Y) + Math.max(...Y)) / 2 - q.y], s = -Math.sin(A) * g[0] + Math.cos(A) * g[1] >= 0 ? 1 : -1, kind = c.z1 > 150 ? 'wardrobe' : c.z1 > 68 && long < 105 ? 'dresser' : 'sideboard', d = KINDS[kind].d[2], push = (d - Math.min(q.w, q.d)) / 2; R.push({ kind, x: q.x + Math.sin(A) * s * push, y: q.y - Math.cos(A) * s * push, r: (a + (s > 0 ? 0 : 180)) % 360, w: long, d, h: c.z1, score: c.area }); continue; }
      if (!b || b.d0 > 70) { if (cook && c.z1 < 110 && big > 70) R.push({ ...free('island', c, W >= D ? 0 : 90), w: big, d: small }); else if (big > 40) R.push({ ...free(c.z1 > 150 ? 'bookcase' : 'sideboard', c, W >= D ? 0 : 90), w: big, d: small }); continue; }
      if (c.z0 > 105 && b.s1 - b.s0 < 42) continue; if (c.z0 > 105) { R.push(wall(cook ? 'wallunit' : 'wallshelf', b, c, { up: c.z0, h: c.z1 - c.z0, d: cook ? 35 : 25, score: 300 })); continue; }
      if (cook || top > 0.4) { if (c.z1 > 175 && c.z0 < 60) { R.push(wall('counter', b, c, { h: 90, d: 62 })); R.push(wall('wallunit', b, c, { h: 70, d: 35, up: 145 })); } else R.push(wall('counter', b, c, { h: 90, d: 62 })); continue; }
      if (c.z1 > 150) R.push(wall(book > 0.5 ? 'bookcase' : 'wardrobe', b, c, { h: c.z1 > H - 25 ? Math.min(H - 2, 278) : c.z1 })); else R.push(wall(book > 0.6 ? 'shelf' : w < 105 && c.z1 > 68 ? 'dresser' : c.z1 < 62 ? 'tv' : 'sideboard', b, c)); continue; }
    if (c.g === 'rug') { R.push({ ...free('rug', c, W >= D ? 0 : 90), w: big, d: small, h: 1 }); continue; }
    if (c.g === 'lamp') { if (c.z1 > 115 && c.z0 < 95) R.push(free('lamp', c, 0, { w: 38, d: 38 })); continue; }
    if (c.g === 'plant') { if (c.z0 < 60 && c.z1 > 35 && big > 18) R.push(free('plant', c, 0, { d: W })); continue; }
    if (c.g === 'tv') { continue; }
    if (c.g === 'sink') { if (b) R.push(wall(cook && L.some(q => q.g === 'hob' || q.g === 'fridge') ? 'sink' : 'basin', b, c, { w: cook ? 80 : clamp(b.s1 - b.s0, 45, 120), d: cook ? 62 : 48, h: cook ? 90 : 85 })); continue; }
    const K = { fridge: 'fridge', hob: 'hob', dish: 'dishwasher', washer: 'washer', bath: 'bath', wc: 'wc', shower: 'shower', fire: 'fireplace', crib: 'crib' }[c.g]; if (K && b && b.d0 < 90) R.push(wall(K, b, c));
  }
  for (const c of tvs) { const m = [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2], b = near(c), wide = c.turned ? Math.max(c.turned.w, c.turned.d) : Math.max(c.x1 - c.x0, c.y1 - c.y0); if (wide < 38 || c.z1 - c.z0 < 18) continue;
    const on = R.find(q => ['sideboard', 'dresser', 'console', 'tv', 'coffee', 'desk', 'wardrobe', 'bookcase'].includes(q.kind) && (() => { const p = q.wall ? onWall(q.wall, q.s, q.d / 2) : [q.x, q.y]; return Math.hypot(p[0] - m[0], p[1] - m[1]) < q.w / 2 + 12; })()); if (on) { if (on.kind === 'desk' || on.kind === 'wardrobe' || on.kind === 'bookcase') { if (c.z0 < 95) continue; } else { on.kind = 'tv'; on.w = Math.max(on.w, wide * 1.1); on.h = clamp(c.z0, 32, 78); on.inch = clamp(wide / 2.214, 19, 100); continue; } }
    if (b && Math.abs(b.d0) < 45) R.push({ kind: 'walltv', wall: b.w, s: (b.s0 + b.s1) / 2, w: b.s1 - b.s0, d: 7, h: c.z1 - c.z0, up: c.z0, score: 3000 }); }
  // flat on the wall: radiators, mirrors, curtains come from the wall sheets
  T.forEach((S, i) => { const w = ws[i]; for (const [k, kind, a, b] of [['tv', 'walltv', 45, 25], ['heat', 'radiator', 35, 25], ['mirror', 'mirror', 35, 45]]) for (const q of blobs(S, k)) { const W = (q.i1 - q.i0 + 1) * w.len / S.nx, h = (q.j1 - q.j0 + 1) * H / S.nz, up = q.j0 * H / S.nz; if (W < a || h < b || k === 'mirror' && W > 170) continue; if (k === 'tv' && (W > 190 || W < 1.1 * h || up < 55 || R.some(r => r.kind === 'walltv' && r.wall === w && Math.abs(r.s - (q.i0 + q.i1 + 1) / 2 * w.len / S.nx) < 60))) continue; R.push({ kind, wall: w, s: (q.i0 + q.i1 + 1) / 2 * w.len / S.nx, w: W, d: KINDS[kind].d[2], h, up: k === 'tv' ? up : undefined, score: k === 'mirror' ? 300 : 3000 }); }
    for (const q of S.cloth || []) if (q.w > 20 && q.z1 - q.z0 > 80) S.hung = [...(S.hung || []), q];
    const hang = (S.hung || []).sort((p, q) => p.at - q.at), row = []; for (const q of hang) { const l = row.at(-1), pair = l && holes.some(h => h.wall === i && l.at + l.w > h.at - 40 && q.at < h.at + h.w + 40); /* both hang at the same window */ if (l && (q.at - l.at - l.w < 30 || pair)) { l.w = q.at + q.w - l.at; l.z1 = Math.max(l.z1, q.z1); } else row.push({ ...q }); } for (const q of row) if (q.w > 60) R.push({ kind: 'curtain', wall: w, s: q.at + q.w / 2, w: q.w, d: 12, h: Math.min(q.z1, H - 3), score: 200, thin: true }); });
  return R;
}
const gap = (a, b) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1);
/** a chair looks at its table, a seat at the low table or into the room */
function look(m, D, L, P, chair) { const T = L.filter(c => c.g === 'table' && (chair ? c.z1 > 55 : true)).map(c => [clamp(m[0], c.x0, c.x1), clamp(m[1], c.y0, c.y1), Math.hypot((c.x0 + c.x1) / 2 - m[0], (c.y0 + c.y1) / 2 - m[1]), (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]).filter(t => Math.hypot(t[0] - m[0], t[1] - m[1]) < (chair ? 75 : 190)).sort((a, b) => a[2] - b[2])[0], X = P.map(p => p[0]), Y = P.map(p => p[1]), g = T ? [T[3], T[4]] : [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2]; return D.slice().sort((a, b) => (b[0] * (g[0] - m[0]) + b[1] * (g[1] - m[1])) - (a[0] * (g[0] - m[0]) + a[1] * (g[1] - m[1])))[0]; }
function blobs(S, k, least = 20, full = 0.5) { const { nx, nz, top } = S, id = new Uint8Array(nx * nz), out = []; for (let i = 0; i < nx * nz; i++) { if (top[i] !== k || id[i]) continue; const st = [i], q = { i0: 1e9, i1: 0, j0: 1e9, j1: 0, n: 0, all: [] }; id[i] = 1; while (st.length) { const p = st.pop(), x = p % nx, y = p / nx | 0; q.n++; q.all.push(p); q.i0 = Math.min(q.i0, x); q.i1 = Math.max(q.i1, x); q.j0 = Math.min(q.j0, y); q.j1 = Math.max(q.j1, y); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < nx && v < nz && !id[v * nx + u] && top[v * nx + u] === k) { id[v * nx + u] = 1; st.push(v * nx + u); } } } if (q.n > least && q.n > full * (q.i1 - q.i0 + 1) * (q.j1 - q.j0 + 1)) out.push(q); } return out; }

/** a found thing in true centimetres as an item of the app; sizes stay inside what such furniture has. */
function dress(t, m) {
  const K = KINDS[t.kind]; if (!K) return null; const fit = (v, r) => Math.round(clamp(v * m, r[0], r[1])), w = fit(t.w, K.w), d = K.disc ? w : fit(t.d ?? K.d[2], K.d), h = fit(t.h, K.h), it = make(t.kind, { w, d, h }); if (t.up !== undefined) it.up = Math.round(t.up * m); if (t.inch) it.inch = Math.round(clamp(t.inch * m, 19, 100));
  if (t.wall) { it.r = facing(t.wall.n); const L = t.wall.len * m, [x, y] = onWall({ ...t.wall, a: t.wall.a.map(v => v * m), len: L }, clamp(t.s * m, Math.min(w / 2, L / 2), Math.max(L / 2, L - w / 2)), d / 2 + (t.thin ? 0 : 1)); it.x = x; it.y = y; } else { it.r = t.r || 0; it.x = t.x * m; it.y = t.y * m; }
  it.score = t.score; return it;
}

const HUNG = { walltv: 1, wallshelf: 1, wallunit: 1, mirror: 1 }, FLAT = { rug: 1, roundrug: 1, curtain: 1, walltv: 1, wallunit: 1, wallshelf: 1, aircon: 1, mirror: 1, radiator: 1, lamp: 1, tv: 1 };
/** corners of a turned box */
const box = i => { const a = (i.r || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [i.x + c * u * i.w / 2 - s * v * i.d / 2, i.y + s * u * i.w / 2 + c * v * i.d / 2]); };
const over = (a, b) => { let n = 0, k = 0; const q = box(b); for (let u = 0.1; u < 1; u += 0.2) for (let v = 0.1; v < 1; v += 0.2) { const A = box(a), x = A[0][0] + (A[1][0] - A[0][0]) * u + (A[3][0] - A[0][0]) * v, y = A[0][1] + (A[1][1] - A[0][1]) * u + (A[3][1] - A[0][1]) * v; k++; if (inside(q, x, y)) n++; } return n / k; };
function tidy(L, P) {
  // a seat at the dining table is a chair, whatever its cushions looked like
  const T = L.filter(i => i.kind === 'dining' || i.kind === 'round'); for (const i of L) if (i.kind === 'armchair' && T.some(q => { const a = (q.r || 0) * Math.PI / 180, dx = i.x - q.x, dy = i.y - q.y, u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - q.w / 2, v = Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) - q.d / 2; return Math.max(u, v) < 45 && Math.min(u, v) < 10; })) { const K = KINDS.chair; Object.assign(i, make('chair', {}), { x: i.x, y: i.y, r: i.r, score: i.score, w: K.w[2], d: K.d[2], h: K.h[2] }); }
  const W = wallsOf(P), out = []; for (const i of L.sort((a, b) => b.score - a.score)) {
    if (!inside(P, i.x, i.y) && !FLAT[i.kind]) continue;
    if (!FLAT[i.kind] || i.kind === 'lamp') { for (const w of W) { const on = (i.x - w.a[0]) * w.t[0] + (i.y - w.a[1]) * w.t[1]; if (on < 0 || on > w.len) continue; const d = Math.min(...box(i).map(p => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1])); if (d < 0 && d > -80) { i.x -= w.n[0] * d; i.y -= w.n[1] * d; } }
      if (out.some(q => (!FLAT[q.kind] || q.kind === i.kind) && over(i, q) > (i.kind === 'chair' || i.kind === 'stool' ? 0.6 : 0.4))) continue; }
    else if (out.some(q => (q.kind === i.kind || HUNG[q.kind] && HUNG[i.kind]) && over(i, q) > 0.25)) continue;
    out.push(i); }
  // avoid hallucinating 4 decorative chairs on detected tables when real chairs were detected in the room
  for (const t of out) if ((t.kind === 'dining' || t.kind === 'round') && out.some(q => q.kind === 'chair' && Math.hypot(q.x - t.x, q.y - t.y) < Math.max(t.w, t.d) / 2 + 100)) t.seats = 0;
  return out;
}
