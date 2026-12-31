// One room out of several tracked photos (js/cam.js): the phone knows where it stood, how high and where it looked, but the photos need not show the whole room.
//   tracked(F, { err }) → as room() in scan-room.js: { ok, draft, out, size, plan }, and part: 0 to 1, how much of the way round was seen
//     F: pictures as in scan-geo.js, p in true cm above the floor, dep in the net's metres; err: doubt of every length, in parts
// The turn on the spot (scan.js) sees every wall and calls room() straight away. Here four things are added:
//   1. the names are moved up a little: the net that gives them puts every edge about 1.5 of its 512 rows too low (lab/cam-shift.mjs: the same picture upside down)
//   2. the depth net gets its scale from the floor of each picture: how far the floor is under every dot is known, because the height of the lens is
//   3. where neither floor nor ceiling is seen at the foot of a wall, that distance says how far the wall is
//   4. where nobody looked, the room is closed at the furthest place that was seen, and that wall is marked as not seen
// Plain sums, no page: runs in a worker (scan-live.js) and in tests.
import { room } from './scan-room.js';
import { viewOf } from './view.js';
import { FLOOR, CEIL, WALLISH, edges, atlas, corners, indoors } from './scan-geo.js';

const RAD = Math.PI / 180, TAU = 2 * Math.PI, hyp = Math.hypot, med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, at = (L, t) => L.length ? L[Math.min(L.length - 1, t * L.length | 0)] : 0;
const PLAIN = new Uint8Array(256); for (const i of [0, 14, 18, 22]) PLAIN[i] = 1; // what lies on the wall: wall, door, curtain, picture

/** the net's names, 1.5 rows of 512 higher. Half a row needs a map with twice the rows */
const LOW = 1.5 / 512;
export function lifted(f) {
  if (f.lifted) return f; f = { ...f, lab: indoors(f.lab, f.W, f.H) }; const W = f.W, H = f.H * 2, by = Math.round(LOW * H), lab = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { const s = Math.min(f.H - 1, (y + by) >> 1) * W; lab.set(f.lab.subarray(s, s + W), y * W); } return { ...f, lab, H, lifted: true, edges: undefined, map: undefined };
}

/** some dots of a picture: { l: name, D: direction in the room (1 ahead), z: the net's cm ahead, 0 without a depth net } */
export function dots(f, n = 60) {
  const L = [], w = f.dep ? f.dw : Math.round(n * Math.min(1, f.fy / f.fx)), h = f.dep ? f.dh : Math.round(n * Math.min(1, f.fx / f.fy)), st = Math.max(1, Math.round(Math.max(w, h) / n)), R = f.R;
  for (let y = st >> 1; y < h; y += st) for (let x = st >> 1; x < w; x += st) {
    const u = (x + 0.5) / w, v = (y + 0.5) / h, z = f.dep ? f.dep[y * w + x] * 100 : 0; if (f.dep && !(z > 15)) continue;
    const a = (u - 0.5) / f.fx, b = (0.5 - v) / f.fy; L.push({ l: f.lab[Math.min(f.H - 1, v * f.H | 0) * f.W + Math.min(f.W - 1, u * f.W | 0)], D: [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]], z });
  }
  return L;
}

/** The net's distances made true with the floor: true = k · net + b. Pictures that show too little floor get the usual factor of the others → { k, b, own } for each picture */
export function floorScale(F, V) {
  const own = F.map((f, i) => {
    const A = V[i].filter(q => FLOOR[q.l] && q.D[2] < -0.12).map(q => [q.z, -f.p[2] / q.D[2]]).filter(([z, t]) => t > 0.3 * z && t < 3 * z && t < 700); if (A.length < 25) return null; const k1 = med(A.map(a => a[1] / a[0])); let k = k1, b = 0;
    for (let it = 0; it < 8; it++) { // a straight line, dots that lie far off count little, the shift is held back
      let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (const [z, t] of A) { const w = 1 / (t * t) / (1 + ((k * z + b - t) / t / 0.06) ** 2); sw += w; sx += w * z; sy += w * t; sxx += w * z * z; sxy += w * z * t; }
      const hold = A.length * 0.04 / 40 ** 2, d = (sw + hold) * sxx - sx * sx; if (Math.abs(d) < 1e-12) break; k = ((sw + hold) * sxy - sx * sy) / d; b = (sy - k * sx) / (sw + hold); if (!(k > 0.6 * k1 && k < 1.7 * k1)) { k = k1; b = 0; break; }
    }
    return { k, b, k1, n: A.length };
  });
  const all = own.filter(Boolean).map(q => Math.log(q.k1)), m = all.length ? Math.exp(med(all)) : 1; // one desk taken for floor must not spoil the others: whoever is far off the usual factor gets the usual one
  return own.map(q => q && Math.abs(Math.log(q.k1 / m)) < 0.3 ? { ...q, own: true } : { k: m, b: 0, own: false });
}

/** The net sees walls a little nearer than the floor before them. Where the foot of a wall is in the picture both are known, so the pictures tell the factor themselves → true ÷ net, 1 without enough of them */
export function wallScale(F, V, K) {
  const R = []; F.forEach((f, i) => {
    if (!K[i].own) return; const foot = new Map(), mine = []; for (const e of f.edges) if (!e.up && !e.sort && WALLISH[e.next] && e.w > 0.5) foot.set(Math.round(e.az / RAD), f.p[2] / Math.tan(-e.el));
    for (const q of V[i]) { if (!PLAIN[q.l] || Math.abs(q.D[2]) > 0.4) continue; const r = foot.get(Math.round(Math.atan2(q.D[0], q.D[1]) / RAD)); if (r > 80 && r < 700) mine.push(r / ((K[i].k * q.z + K[i].b) * hyp(q.D[0], q.D[1]))); } if (mine.length > 30) R.push(med(mine));
  });
  return R.length ? Math.exp(Math.max(-0.05, Math.min(0.2, Math.log(med(R)) * R.length / (R.length + 1)))) : 1;
}

/** A desk that fills the lower part of a picture is often called floor, and every wall behind it then stands twice as far away. The two nets give it away:
    the phone knows its height over the floor, and a "floor" that would have to lie more than one and a half times as far as the depth net sees it is a table top. */
const DESK = 1.5, REACH = 0.97; // REACH: so many of the wall's dots lie below its upper end; the few above are slips of the nets
function noDesk(f, L) {
  /* the phone itself found level places here and there in the picture (marks: [u, v, cm above the floor]): a high one on a "floor" settles it */ let high = 0, flat = 0; for (const [u, v, z] of f.marks || []) if (FLOOR[f.lab[Math.min(f.H - 1, v * f.H | 0) * f.W + Math.min(f.W - 1, u * f.W | 0)]]) { if (z > 25) high++; else flat++; } const sure = high >= 4 && high > 3 * flat;
  const R = L.filter(q => FLOOR[q.l] && q.D[2] < -0.12).map(q => -f.p[2] / q.D[2] / q.z); if (!sure && (flat >= 4 || !f.dep || R.length < 25 || med(R) < DESK)) return false;
  for (let i = 0; i < f.lab.length; i++) if (FLOOR[f.lab[i]]) f.lab[i] = 15; for (const q of L) if (FLOOR[q.l]) q.l = 15; return true;
}

/** how far the plain wall is at every bearing, out of the distances: edges of the third sort for outline() */
function byDepth(f, k, L, s, far) {
  const N = new Map(), out = []; if (f.dep) for (const q of L) { if (!PLAIN[q.l] || Math.abs(q.D[2]) > 0.55) continue; const z = (s.k * q.z + s.b) * far, h = hyp(q.D[0], q.D[1]); if (f.p[2] + q.D[2] * z < 12) continue; const j = Math.round(Math.atan2(q.D[0], q.D[1]) / RAD / 1.5); (N.get(j) || N.set(j, []).get(j)).push(z * h); }
  for (const [j, R] of N) { if (R.length < 4) continue; const r = med(R), wide = med(R.map(v => Math.abs(v - r))) / r; if (r > 40 && r < 1100) out.push({ k, az: j * 1.5 * RAD, el: -Math.atan(f.p[2] / r), up: 0, w: Math.min(1, R.length / 12) * (s.own ? 0.7 : 0.35) * (wide > 0.12 ? 0.3 : 1), next: 0, sort: 3, r }); }
  return out;
}

/** What is said to be the doubt has to hold in about four rooms of five. When only a part of the room was seen, the lines fit each other better than they fit the room (a door taken for a wall, a ceiling out of the picture):
    measured with 1, 2 and 4 photos in five rooms (lab/honest.mjs). A ceiling that was in no picture: 30 parts in 100. The lines of a whole turn fit each other to 3 in 100 and the room only to 7, because all of them are off the same way
    (lab/plan.mjs). broad: four pictures or more over more than a quarter of the way round, as from a corner to the other wall (lab/sweep.mjs: four rooms of five to 6 in 100, the height to 6) */
function honest(d, roof, all, broad) { d.herr = Math.max(d.herr, d.h * (all ? 0.07 : roof ? broad ? 0.08 : 0.11 : 0.3)); for (const s of d.sides) if (s.seen) s.err = all ? Math.max(s.err, s.cm * 0.07) : hyp(s.err, s.cm * (broad ? 0.08 : 0.13)); }

/** Did somebody also look a little higher, where the walls meet the ceiling, at least half of the way round? */
const HIGH = Math.sin(10 * RAD);
function brow(F) { const on = new Uint8Array(72); for (const f of F) if (f.R[8] >= HIGH) { const y = Math.atan2(f.R[2], f.R[5]), h = Math.atan(0.5 / f.fx); for (let a = -h; a <= h; a += 0.04) on[((Math.round((y + a) / TAU * 72) % 72) + 72) % 72] = 1; } return on.reduce((s, v) => s + v, 0) > 36; }

/** A step of a hand's width in a long wall, smaller than the doubt of the two pieces beside it, is nothing that was seen: two readings of the same wall. They become one, where the surer of them lies */
const STEPS = 45;
export function smooth(out) {
  let W = out.walls, E = out.err, P = out.poly; for (let go = 0; go < 4 && P.length > 5; go++) {
    const n = P.length; let hit = -1, low = STEPS; for (let i = 0; i < n; i++) { const a = W[(i + n - 1) % n], b = W[(i + 1) % n], len = hyp(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]), sd = 1.65 * hyp(E[(i + n - 1) % n] ?? 10, E[(i + 1) % n] ?? 10), blind = Math.min(a.n || 0, b.n || 0) <= 3; if (a.nx * b.nx + a.ny * b.ny > 0.9 && len < low && (len < sd || blind)) { low = len; hit = i; } } if (hit < 0) break;
    const ia = (hit + n - 1) % n, ib = (hit + 1) % n, a = W[ia], b = W[ib], wa = (a.n || 0) + 0.1, wb = (b.n || 0) + 0.1, one = { ...(wa > wb ? a : b), d: (a.d * wa + b.d * wb) / (wa + wb), n: (a.n || 0) + (b.n || 0), span: (a.span || 0) + (b.span || 0), seen: (a.seen || 0) + (b.seen || 0), ...(a.open || b.open ? { open: [...(a.open || []), ...(b.open || [])] } : {}) }, err = Math.sqrt((wa * (E[ia] ?? 10) ** 2 + wb * (E[ib] ?? 10) ** 2) / (wa + wb)) + low * Math.min(wa, wb) / (wa + wb);
    const keep = W.map((w, i) => i === ia ? one : i === hit || i === ib ? null : w), W2 = keep.filter(Boolean), E2 = E.map((e, i) => i === ia ? err : e).filter((_, i) => keep[i]), P2 = corners(W2); if (!P2) break; W = W2; E = E2; P = P2;
  }
  return P === out.poly ? out : { ...out, poly: P, walls: W, err: E };
}
/** A length is only known when both walls at its ends were looked at. Where nobody looked the room was closed somewhere, and such a wall must not pass for a measured one */
function unseen(r) {
  const { ws, cams } = r.plan, half = cams.map(C => Math.atan(0.5 / C.fx)), at = cams.map(C => Math.atan2(C.R[5], C.R[2])), n = ws.length, shown = ws.map(w => { let k = 0; for (let i = 1; i < 10; i++) { const x = w.a[0] + (w.b[0] - w.a[0]) * i / 10, y = w.a[1] + (w.b[1] - w.a[1]) * i / 10; if (cams.some((C, j) => C.R[8] > -0.6 && Math.abs(Math.atan2(Math.sin(Math.atan2(y - C.p[1], x - C.p[0]) - at[j]), Math.cos(Math.atan2(y - C.p[1], x - C.p[0]) - at[j]))) < half[j])) k++; } return k > 3; });
  r.draft.sides.forEach((s, i) => { if (s.seen && !(shown[(i + 1) % n] && shown[(i + n - 1) % n])) { s.seen = false; s.err = Math.max(s.err, 0.28 * s.cm); s.own = Math.max(s.own, 0.28 * s.cm); } });
}

export function tracked(F0, o = {}) {
  if (!F0.length || F0.some(f => !f.lab)) return { ok: false, why: 'few' };
  let F = F0.map(lifted); const V = F.map(f => dots(f)), desks = F.filter((f, i) => noDesk(f, V[i])).length, K = floorScale(F, V), X = [], top = [], tall = []; F.forEach((f, i) => { f.edges = edges(f, i, f.map = atlas()); }); const far = wallScale(F, V, K), more = F.flatMap((f, i) => byDepth(f, i, V[i], K[i], far));
  F = F.map((f, i) => ({ ...f, dep: f.dep && f.dep.map(v => Math.max(0.1, v * K[i].k + K[i].b / 100)) }));
  F.forEach((f, i) => { for (const q of V[i]) { const z = q.z * K[i].k + K[i].b; if (FLOOR[q.l] && q.D[2] < -0.02) { const t = -f.p[2] / q.D[2]; if (t < (F[i].dep ? 1.35 * z + 40 : 1200)) X.push([f.p[0] + q.D[0] * t, f.p[1] + q.D[1] * t]); } else if (PLAIN[q.l] && z) { X.push([f.p[0] + q.D[0] * z * far, f.p[1] + q.D[1] * z * far]); if (K[i].own) tall.push(f.p[2] + q.D[2] * z * far); } else if (CEIL[q.l] && q.D[2] > 0.1 && K[i].own) top.push(f.p[2] + q.D[2] * z); } });
  /* no ceiling is lower than the walls that carry it: what is seen lower down is the next room through an open door, or a beam */
  const reach = tall.length > 100 ? at(tall.sort((a, b) => a - b), REACH) : 0, over = top.filter(v => v > 0.94 * reach);
  /* how much of the way round was looked at, from the middle of the places where the phone was */
  const c = [0, 1].map(j => F.reduce((s, f) => s + f.p[j], 0) / F.length), seen = new Uint8Array(90); for (const f of F) { const y = Math.atan2(f.R[2], f.R[5]), h = Math.atan(0.5 / f.fx); if (f.R[8] < -0.6) continue; for (let a = -h; a <= h; a += 0.03) seen[((Math.round((y + a) / TAU * 90) % 90) + 90) % 90] = 1; }
  const part = seen.reduce((s, v) => s + v, 0) / 90, whole = part > 0.93, behind = Math.max(0, ...F.map(f => hyp(f.p[0] - c[0], f.p[1] - c[1]))) + 45;
  const few = Math.max(1, Math.floor(X.length / 3000)), Y = X.filter((_, i) => i % few === 0), made = (P, th, m) => [0, 1, 2, 3].map(q => { const t = th + q * Math.PI / 2, nx = Math.cos(t), ny = Math.sin(t), L = new Float64Array(Y.length); for (let i = 0; i < L.length; i++) L[i] = (Y[i][0] - m[0]) * nx + (Y[i][1] - m[1]) * ny; L.sort(); return { q, d: Math.max(behind, at(L, 0.985)) }; });
  const bare = whole && !brow(F); /* round once, but never up to the ceiling: what the lines say about the height may be the top of a curtain, so it is a usual height, or that of the walls that were seen, and the doubt stays wide */
  const ownK = K.filter(k => k.own && k.k > 0).map(k => k.k), raw = ownK.length ? med(ownK) : med(K.filter(k => k.k > 0).map(k => k.k)) || 1;
  const roof = !whole && over.length > 40 && med(over) > 195, /* the whole way round there are ceiling edges enough, and those are more exact than the net's distances; lower than 1.95 m is the next room, or a slip */ q = { metric: o.metric === false ? false : (o.err || 0.015), ...(o.metric === false ? { raw } : {}), ...(o.body ? { body: o.body } : {}), tracked: true, smooth, photo: !whole, roof, bare, more, ...(whole ? {} : { walls: made }), ...(roof ? { sd: { H: 12 } } : {}), ...o.more }; if (roof) q.top = med(over); else if (!whole || bare) q.top = Math.max(reach, med(F.map(f => f.p[2])) * 1.78);
  const r = room(F, q); if (r.ok && !whole) unseen(r); if (r.ok) honest(r.draft, roof, whole && !bare, F.length > 3 && part > 0.27); return { ...r, part, whole, roof, bare, K, far, desks };
}

/** for the worker: the draft for the page, and for every photo named in o.show the camera in that room (view.js) */
export function joined(F, o = {}) {
  const r = tracked(F, o); if (!r.ok) return { draft: null, why: r.why, part: r.part || 0 };
  const views = (o.show || []).map(id => { const i = F.findIndex(f => f.id === id), C = r.plan.cams[i], w = F[i] && F[i].w || 3, h = F[i] && F[i].h || 4; if (!C || !C.f.dep) return null; try { return viewOf({ plan: { ...r.plan, cams: [C] }, size: r.size, F: C.f, scale: { err: Math.max(0.02, r.size.sd * 1.65) } }, w, h); } catch (e) { console.warn(e); return null; } });
  return { draft: r.draft, why: '', part: r.part, whole: r.whole, views, r };
}
