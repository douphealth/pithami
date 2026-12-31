// One photo → the room: the names of things, the distances of the depth net and the straight lines of the picture together.
//   photo({ lab, W, H, dep, dw, dh, w, h, f, D }, o) → like room() in scan-room.js; view: the camera in the room for the screen
//     sharp: the distances come from the large net (big.js) and are trusted more
//     lab, dep: from brain.js (dep in metres straight ahead, for the lens f0 it was asked with); w, h: the photo; f: lens in parts of the longer side or 0
//     boxes (or box): what the finder of things saw, [[u0, v0, u1, v1, class, score, …] …] (Objects365), only for mirrors; may be missing
//     D: directions of the room from snap-worker.js: [{ q: [ln f, yaw, pitch, roll …], v }]
import { outline, edges, atlas, turn as turnOf, FLOOR, CEIL } from './scan-geo.js';
import { finish } from './scan-room.js';
import { solve, USUAL } from './scan-walls.js';
import { viewOf } from './view.js';
import { turn, angles, box, inView } from './snap-geo.js';
const RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
const PLAIN = new Uint8Array(256); for (const i of [0, 14, 18, 22]) PLAIN[i] = 1; // what lies on the wall: wall, door, curtain, picture
/** snap-geo's turn (room to camera: right, up, back; Y up, Z towards the person) → R of scan-geo.js (world from camera) */
export const worldR = q => { const T = turn(q); return [T[0], T[3], -T[6], -T[2], -T[5], T[8], T[1], T[4], -T[7]]; };
const labOf = (p, u, v) => p.lab[Math.min(p.H - 1, v * p.H | 0) * p.W + Math.min(p.W - 1, u * p.W | 0)];

/** the dots of the depth net in space, in the camera's own axes (right, up, ahead), cm; with the way the surface looks */
function cloud(p, fx, fy) {
  const st = Math.max(2, Math.round(p.dw / 70)), A = [], at = (x, y) => { const z = p.dep[y * p.dw + x] * 100; return [((x + 0.5) / p.dw - 0.5) / fx * z, (0.5 - (y + 0.5) / p.dh) / fy * z, z]; }, s = st + 1;
  for (let y = s; y < p.dh - s; y += st) for (let x = s; x < p.dw - s; x += st) { const l = labOf(p, (x + 0.5) / p.dw, (y + 0.5) / p.dh), a = at(x, y), b = at(x + s, y), c = at(x - s, y), d = at(x, y - s), e = at(x, y + s); if (!(a[2] > 20)) continue; const u = [b[0] - c[0], b[1] - c[1], b[2] - c[2]], v = [d[0] - e[0], d[1] - e[1], d[2] - e[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const k = Math.hypot(...n); if (!(k > 0) || Math.max(Math.abs(b[2] - a[2]), Math.abs(c[2] - a[2]), Math.abs(d[2] - a[2]), Math.abs(e[2] - a[2])) > 0.12 * a[2]) continue; n = n.map(w => w / k); if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0) n = n.map(w => -w); A.push({ a, n, l, x, y }); }
  return A;
}
const by = (R, a) => [R[0] * a[0] + R[1] * a[1] + R[2] * a[2], R[3] * a[0] + R[4] * a[1] + R[5] * a[2], R[6] * a[0] + R[7] * a[1] + R[8] * a[2]];
/** how well a direction of the room agrees with the depth: floors lie flat, walls stand along the two directions */
function agree(A, R) { let s = 0, k = 0; for (const { n, l } of A) { const fl = FLOOR[l] || CEIL[l]; if (!fl && !PLAIN[l]) continue; const m = by(R, n), c = fl ? Math.abs(m[2]) : Math.max(Math.abs(m[0]), Math.abs(m[1])), a = Math.acos(clamp(c, 0, 1)) / RAD; s += Math.exp(-0.5 * (a / 7) ** 2); k++; } return k ? s / k : 0; }
/** without usable lines: up from the floor, then the way of the walls */
function fromDepth(A) {
  let R = turnOf(0, -8 * RAD, 0); const F = A.filter(p => FLOOR[p.l]).map(p => p.n), C = A.filter(p => CEIL[p.l]).map(p => p.n.map(v => -v)), V = F.length > 20 ? F : C.length > 20 ? C : null; if (V) { const m = [0, 1, 2].map(i => med(V.map(n => n[i]))), k = Math.hypot(...m); const u = m.map(v => v / k), pitch = Math.asin(clamp(u[2] * -1, -1, 1)), roll = Math.atan2(u[0], u[1]); let best = -1; for (const p of [pitch, -pitch]) for (const r of [roll, -roll]) { const Q = turnOf(0, p, r), z = by(Q, u)[2]; if (z > best) { best = z; R = Q; } } }
  let best = -1, yaw = 0; const pr = y => { const c = Math.cos(y), s = Math.sin(y); return [c * R[0] + s * R[3], c * R[1] + s * R[4], c * R[2] + s * R[5], c * R[3] - s * R[0], c * R[4] - s * R[1], c * R[5] - s * R[2], R[6], R[7], R[8]]; }; for (let d = -45; d < 45; d += 1.5) { const v = agree(A, pr(d * RAD)); if (v > best) { best = v; yaw = d * RAD; } } return pr(yaw);
}
/** the photo and what the nets saw in it, for one lens and one way of holding the phone */
function frame(p, B, f0) {
  const { R, fx, fy } = B, k = B.f / f0, W = B.A.map(q => ({ ...q, w: by(R, q.a.map(v => v * k)), m: by(R, q.n) })), low = W.filter(q => FLOOR[q.l] && Math.abs(q.m[2]) > 0.8).map(q => -q.w[2]), high = W.filter(q => CEIL[q.l] && Math.abs(q.m[2]) > 0.8).map(q => q.w[2]);
  const eye = low.length > 25 ? med(low) : 0, h = eye > 40 && eye < 260 ? eye : 145, F = { R, fx, fy, p: [0, 0, h], lab: p.lab, W: p.W, H: p.H, dep: p.dep.map(v => v * k), dw: p.dw, dh: p.dh }; return { F, W, h, eye: eye > 40 && eye < 260 ? eye : 0, top0: high.length > 25 ? h + med(high) : 0 };
}
/** the walls out of floor lines, ceiling lines and distances */
function free(p, B, f0, o) {
  const { F, W, h, eye, top0 } = frame(p, B, f0), N = new Map(); // how far the plain wall is at every bearing, from the depth
  for (const q of W) { if (!PLAIN[q.l] || Math.abs(q.m[2]) > 0.5) continue; const r = Math.hypot(q.w[0], q.w[1]), z = q.w[2] + h; if (z < 15 || r < 40) continue; const j = Math.round(Math.atan2(q.w[0], q.w[1]) / RAD / 1.5); (N.get(j) || N.set(j, []).get(j)).push(r); }
  const more = []; for (const [j, L] of N) if (L.length > 3) { const r = med(L); more.push({ az: j * 1.5 * RAD, el: -Math.atan(h / r), up: 0, w: Math.min(1, L.length / 12) * 0.8, next: 0, sort: 3, r, k: 0 }); }
  // walls that the photo does not show: behind the person, and beside where the picture ends
  const X = W.filter(q => FLOOR[q.l] || PLAIN[q.l]).map(q => q.w), ex = X.map(q => q[0]).sort((a, b) => a - b), ey = X.map(q => q[1]).sort((a, b) => a - b), a = (L, t) => L.length ? L[Math.min(L.length - 1, t * L.length | 0)] : 0, made = [{ q: 0, d: Math.max(60, a(ex, 0.985)) }, { q: 2, d: Math.max(60, -a(ex, 0.015)) }, { q: 1, d: Math.max(80, a(ey, 0.985)) }, { q: 3, d: 45 }];
  F.edges = edges(F, 0, F.map = atlas());
  const ups = F.edges.filter(e => e.up && e.w > 0.3), q = { photo: true, sharp: !!p.sharp, eye, th: 0, arm: 0, more, walls: () => made, top: 0, ...o, sd: { arm: 0, drift: 0, lean: 0, tilt: 0.5 * RAD, h: eye ? 0.05 : 0.12, H: top0 ? 12 : 80, ...(o.sd || {}) } }; if (!ups.some(e => e.sort === 0)) q.top = top0 || h * 1.78;
  const out = outline([F], q); if (!out.ok) return { ok: false, why: out.why }; q.roof = !!(top0 || ups.length > 5); return { ok: true, F, out, q, eye, B };
}
/** the walls as a box that somebody else has found (snap-worker.js) or that the person has put right: q of snap-geo.js */
function boxed(p, B, f0, b, o) {
  const { F, h, eye, top0 } = frame(p, B, f0), { a, b: r, c, d } = box(b), g = o.behind ?? 0.3, H = h * (1 + c), e = o.fixed ? 1 : 0.02 * h * d;
  if (Array.isArray(p.corr) && p.corr.length === 4 && F.dep) {
    const cr = p.corr, dep = new Float32Array(F.dep.length);
    for (let y = 0, i = 0; y < F.dh; y++) for (let x = 0; x < F.dw; x++, i++) {
      const z = F.dep[i] * 100;
      dep[i] = z > 0 ? z * Math.exp(cr[0] + cr[1] * Math.log(z / 250) + cr[2] * ((x + 0.5) / F.dw - 0.5) + cr[3] * ((y + 0.5) / F.dh - 0.5)) / 100 : 0;
    }
    F.dep = dep;
  }
  F.map = atlas(); F.edges = []; const S = Math.max(p.w, p.h), see = o.see || inView(b, p.w / S / 2, p.h / S / 2), w = (yes, err) => ({ n: yes === false ? 0 : 20, made: false, err });
  const out = { ok: true, th: 0, H, M: { H, tilt: 0, lean: 0, drift: 0, arm: 0, h: 1 }, poly: [[-a, d], [r, d], [r, -g], [-a, -g]].map(q => q.map(v => v * h)), walls: [w(see.B), w(see.R), w(false), w(see.L)], err: [e, e, 0.15 * h, e] };
  return { ok: true, F, out, q: { photo: true, eye, roof: see.C ?? !!top0, sharp: !!p.sharp, ...o }, eye, B, box: true };
}
/** how far the finished walls, floor and ceiling lie from the distances that the net sees: 0 = the same shape */
function off(r) {
  const C = r.plan.cams[0], F = r.F, P = r.plan.P, n = P.length, R = C.R, E = [], S = []; let all = 0;
  for (let y = 3; y < F.dh - 3; y += 5) for (let x = 3; x < F.dw - 3; x += 5) { all++; const l = F.lab[Math.min(F.H - 1, (y + 0.5) / F.dh * F.H | 0) * F.W + Math.min(F.W - 1, (x + 0.5) / F.dw * F.W | 0)], up = CEIL[l], lo = FLOOR[l]; if (!up && !lo && !PLAIN[l]) continue; const z = F.dep[y * F.dw + x] * 100; if (!(z > 30)) continue;
    const a = ((x + 0.5) / F.dw - 0.5) / F.fx, b = (0.5 - (y + 0.5) / F.dh) / F.fy, D = [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]]; let s = D[2] < 0 ? -C.p[2] / D[2] : (r.plan.H - C.p[2]) / D[2], what = D[2] < 0 ? 'f' : 'c';
    for (let i = 0; i < n; i++) { const A = P[i], B = P[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = D[0] * ey - D[1] * ex; if (Math.abs(det) < 1e-9) continue; const u = ((A[0] - C.p[0]) * ey - (A[1] - C.p[1]) * ex) / det, v = ((A[0] - C.p[0]) * D[1] - (A[1] - C.p[1]) * D[0]) / det; if (u > 1 && u < s && v >= 0 && v <= 1) { s = u; what = 'w'; } } E.push(Math.log(s / z)); S.push((what === 'f') === !!lo && (what === 'c') === !!up ? 0 : 1); }
  if (E.length < 60) return { shape: 0.2, names: 0.2, part: E.length / all }; const g = med(E), a = E.map(v => Math.min(0.5, Math.abs(v - g))); return { shape: a.reduce((s, v) => s + v, 0) / a.length, names: S.reduce((s, v) => s + v, 0) / S.length, part: E.length / all };
}
/** the way the photo was taken, for snap-geo.js: the same box, in heights of the eye */
function asBox(r) {
  const C = r.plan.cams[0], R = C.R, T = [R[0], -R[3], R[6], R[1], -R[4], R[7], -R[2], R[5], -R[8]], h = C.p[2], P = r.plan.P, X = Math.max(...P.map(p => p[0])), Y = C.p[1], a = v => Math.log(Math.max(0.05, v / h)); void Y;
  // the turn as rows right, up, back in the axes X right, Y up, Z out of the wall in front
  const M = [T[0], T[2], T[1], T[3], T[5], T[4], T[6], T[8], T[7]]; M[2] = R[3]; M[5] = R[4]; M[8] = -R[5]; M[0] = R[0]; M[3] = R[1]; M[6] = -R[2]; M[1] = R[6]; M[4] = R[7]; M[7] = -R[8];
  return [Math.log(r.B.f), ...angles(M), a(C.p[0]), a(X - C.p[0]), a(r.plan.H - h), a(C.p[1])];
}
/** what the sums cannot know, a cupboard taken for a wall, a foot that is a carpet's edge: 1 σ in parts, by how a wall is held. Measured on rooms with true depth so that nine of ten walls lie inside
    their ± (lab/honest.mjs): its foot is in the picture, its foot is hidden, no floor at all */
const BLIND = { foot: 0.05, hidden: 0.10, bare: 0.18 }, blind = (w, s) => !s.floor ? BLIND.bare : w.foot >= 6 ? BLIND.foot : BLIND.hidden;
/** the walls as scan-walls.js finds them, in the form that finish() takes */
function newer(p, o) {
  /* nobody holds a phone 5 m over the floor: such a height is a fault of the tracking */ const eye = p.eye && p.eye.cm > 30 && p.eye.cm < 260 ? p.eye : null;
  const K = { up: p.up, uperr: p.uperr || 1, eye: eye && eye.cm, eyeerr: eye && eye.err, fromBox: worldR }, s = solve(p, K); if (!s.ok) return s; const S = Math.max(p.w, p.h), fx = s.f * S / p.w, fy = s.f * S / p.h, roof = !!s.roof;
  const F = { R: s.R, fx, fy, p: [0, 0, s.h], lab: s.lab, W: p.W, H: p.H, dep: s.dep.map(v => v / 100), dw: p.dw, dh: p.dh, map: atlas(), edges: [] }, H = roof ? s.H : Math.max(255, s.h + 100), no = w => w.made || w.step;
  const out = { ok: true, th: 0, H, M: { H, tilt: 0, lean: 0, drift: 0, arm: 0, h: 1 }, poly: s.poly, walls: s.walls.map(w => ({ ...w, n: no(w) ? 0 : w.n })), err: s.walls.map(w => no(w) ? 0.15 * s.h : Math.max(1.5, w.d * Math.hypot(Math.min(0.3, w.sd), blind(w, s)))) };
  /* how the net's own metres stand to these centimetres: its vote on the size */ const raw = Math.exp(s.corr[0] - USUAL.c[0]), q = { photo: true, eye: s.floor ? s.h : 0, roof, raw, sharp: !!p.sharp, ...o }; /* the height of the lens says how big everything is, but only where the floor is in the picture */ if (K.eye && s.floor) q.lens = { cm: K.eye, err: K.eyeerr || 2 };
  return { ok: true, F, out, q, eye: s.floor ? s.h : 0, B: { R: s.R, f: s.f, fx, fy, g: s.g, v: s.l, s: s.g + 0.22 * s.l, own: s.own }, s, fresh: true };
}
export function photo(p, o = {}) {
  if (!o.box && !o.old) { const r = newer(p, o); if (r.ok) { let z = null; try { z = finish([r.F], r.out, r.q); } catch (x) { if (o.loud) throw x; } if (z && z.ok) { let low = 0; for (const l of p.lab) if (FLOOR[l] || CEIL[l]) low++; const close = low / p.lab.length < 0.03, e = { ...z, B: r.B, F: r.F, eye: r.eye, s: r.s }, d = off(e), n = z.plan.P.length, bad = d.shape + 0.35 * d.names + 0.006 * (n - 4) - 0.12 * r.B.s + (close ? 0.3 : 0); return { close, ...e, ...d, bad, fresh: true, ...tell(e), ...both(e, p), tried: r.s.tries }; } } }
  const S = Math.max(p.w, p.h), T = [], f0 = p.f0 || p.f || 0.78, long = p.w >= p.h; void long; // f0: the lens the metres were made for
  const view = (R, f, v, more) => { const fx = f * S / p.w, fy = f * S / p.h, A = cloud(p, fx, fy); const g = agree(A, R); return { R, f, fx, fy, A, g, v, s: g + 0.22 * v, ...more }; };
  if (o.box) { const r = boxed(p, view(worldR(o.box), Math.exp(o.box[0]), 1), f0, o.box, o), z = finish([r.F], r.out, r.q), e = { ...z, B: r.B, F: r.F, eye: r.eye }; return { ...e, ...tell(e), ...both(e, p), q: o.box }; }
  const top = Math.max(1e-6, ...(p.D || []).map(d => d.v)); for (const d of p.D || []) T.push(view(worldR(d.q), Math.exp(d.q[0]), d.v / top)); { const f = p.f || f0, A = cloud(p, f * S / p.w, f * S / p.h); T.push(view(fromDepth(A), f, 0.35, { own: true })); }
  for (const q of T) q.s = q.g + 0.22 * q.v - (p.f ? 0 : 0.07 * (Math.log(q.f / 0.76) / 0.17) ** 2); T.sort((a, b) => b.s - a.s);
  // the best ways of holding the phone, each with its own walls; and the box of the line reader. What agrees with the distances wins
  const L = []; for (const B of T.slice(0, o.tries || 3)) if (B.s > T[0].s - 0.25) L.push(free(p, B, f0, o)); for (const b of (p.X || []).slice(0, 2)) L.push(boxed(p, view(worldR(b), Math.exp(b[0]), 1), f0, b, o));
  let best = null, tried = []; for (const r of L) { if (!r.ok) continue; let z; try { z = finish([r.F], r.out, r.q); } catch (e) { tried.push(String(e)); continue; } if (!z.ok) continue; const e = { ...z, B: r.B, F: r.F, eye: r.eye }, d = off(e), n = z.plan.P.length, bad = d.shape + 0.35 * d.names + 0.012 * (n - 4) + (r.box ? 0.01 : 0) - 0.12 * r.B.s; tried.push((r.box ? 'box ' : r.B.own ? 'own ' : 'free ') + [d.shape, d.names, d.part, r.B.s, bad].map(v => v.toFixed(3)).join(' ')); if (!best || bad < best.bad) best = { ...e, ...d, bad, box: r.box, own: r.B.own }; }
  /* neither floor nor ceiling in the picture: how far the walls are is a guess */ let low = 0; for (const l of p.lab) if (FLOOR[l] || CEIL[l]) low++; const close = low / p.lab.length < 0.03;
  if (!best) return { ok: false, why: 'none', close, tried }; if (close) best.bad += 0.3; return { close, ...best, ...tell(best), ...both(best, p), tried };
}
/** the camera in the finished room (view.js), and how far the size may be trusted: err in parts, right in nine of ten.
    The view gets the distances as the net gave them, laid on the found walls: the bending that the solver takes out helps the walls, but not a length between two dots
    (lab/view-both.mjs: 1 of 10 lengths is more than 49 % off with it left in, 53 % with it taken out, SUN rooms) */
function both(r, p) { const z = r.size, by = z.by && z.by !== 'none' && z.by !== 'door' ? z.by : 'guess'; const scale = { by, err: z.err || z.sd * 1.65, votes: z.votes, odd: !!z.odd }; let F = { ...r.F, lab: p.lab }; if (r.s) { const G = []; for (let i = 0; i < p.dep.length; i += 97) if (p.dep[i] > 0) G.push(F.dep[i] / p.dep[i]); const g = med(G); if (g > 0) F = { ...F, dep: p.dep.map(v => v * g) }; }
  return { view: viewOf({ ...r, F, scale }, p.w, p.h), scale }; }
/** what the page needs: the box for the lines over the photo, centimetres per height of the eye, where the lens stands on the plan, how much one may trust it */
function tell(r) { const C = r.plan.cams[0], m = r.size.k; return { q: asBox(r), unit: C.p[2] * m, at: [C.p[0] * m, C.p[1] * m] }; }
